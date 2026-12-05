from datetime import datetime, timedelta, timezone
from hashlib import sha256
import hmac
import secrets
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from pwdlib import PasswordHash
from sqlalchemy import case, delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth_models import AuthSession, AuthThrottle, Profile, User
from app.config import get_settings
from app.database import get_session
from app.schemas import ApiModel
from app.avatar_options import avatar_info

router = APIRouter(prefix='/api', tags=['Account'])
Database = Annotated[Session, Depends(get_session)]
COOKIE = 'gamevault_session'
SESSION_SECONDS = 7 * 24 * 60 * 60
password_hasher = PasswordHash.recommended()
DUMMY_HASH = password_hasher.hash(secrets.token_urlsafe(32))


def digest(value: str) -> str:
    return sha256(value.encode('utf-8')).hexdigest()


class LoginInput(BaseModel):
    model_config = ConfigDict(extra='forbid')
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    @field_validator('email', mode='before')
    @classmethod
    def normalize_email(cls, value):
        return value.strip().lower() if isinstance(value, str) else value


class RegisterInput(LoginInput):
    username: str = Field(pattern=r'^[a-zA-Z0-9_]{3,24}$')
    password: str = Field(min_length=15, max_length=128)


class AccountAvatar(ApiModel):
    key: str
    url: str


class Account(ApiModel):
    id: int
    email: str
    username: str
    display_name: str
    bio: str
    avatar: AccountAvatar | None
    is_public: bool
    library_is_public: bool
    is_email_verified: bool
    role: Literal['user', 'admin']


class ProfileInput(ApiModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)
    display_name: str = Field(min_length=1, max_length=80)
    bio: str = Field(max_length=500)

    @field_validator('display_name')
    @classmethod
    def single_line_name(cls, value):
        if any(ord(character) < 32 or ord(character) == 127 for character in value):
            raise ValueError('Görünen ad tek satır olmalı.')
        return value


class AuthResult(ApiModel):
    user: Account | None
    csrf_token: str | None


class RegistrationResult(ApiModel):
    message: str


def account(user: User) -> dict:
    return {
        'id': user.id,
        'email': user.email,
        'username': user.profile.username,
        'display_name': user.profile.display_name,
        'bio': user.profile.bio,
        'avatar': avatar_info(user.profile),
        'is_public': user.profile.is_public,
        'library_is_public': user.profile.library_is_public,
        'is_email_verified': user.is_email_verified,
        'role': user.role,
    }


def same_origin(request: Request):
    allowed = {origin.strip() for origin in get_settings().auth_allowed_origins.split(',')}
    if request.headers.get('origin') not in allowed:
        raise HTTPException(403, 'İstek kaynağı doğrulanamadı.')


def throttle(db: Session, key: str, limit: int):
    now = datetime.now(timezone.utc)
    db.execute(delete(AuthThrottle).where(AuthThrottle.window_start < now - timedelta(days=1)))
    db.execute(delete(AuthSession).where(AuthSession.expires_at <= now))
    expired = AuthThrottle.window_start <= now - timedelta(minutes=15)
    statement = insert(AuthThrottle).values(key_hash=digest(key), attempts=1, window_start=now)
    statement = statement.on_conflict_do_update(
        index_elements=[AuthThrottle.key_hash],
        set_={
            'attempts': case((expired, 1), else_=AuthThrottle.attempts + 1),
            'window_start': case((expired, now), else_=AuthThrottle.window_start),
        },
    ).returning(AuthThrottle.attempts, AuthThrottle.window_start)
    attempts, start = db.execute(statement).one()
    db.commit()  # Failed authentication must still count toward throttling.
    if attempts > limit:
        wait = max(1, int((start + timedelta(minutes=15) - now).total_seconds()))
        raise HTTPException(
            429,
            'Çok fazla deneme yaptın. Biraz sonra tekrar dene.',
            headers={'Retry-After': str(wait)},
        )


def current_session(request: Request, db: Database) -> AuthSession | None:
    token = request.cookies.get(COOKIE)
    if not token or len(token) > 128:
        return None
    result = db.scalar(
        select(AuthSession).where(
            AuthSession.token_hash == digest(token),
            AuthSession.expires_at > datetime.now(timezone.utc),
        )
    )
    return result if result and result.user.is_active else None


def require_account(
    session: Annotated[AuthSession | None, Depends(current_session)],
) -> AuthSession:
    if session is None:
        raise HTTPException(401, 'Önce giriş yapmalısın.')
    return session


def require_mutation(
    request: Request, session: Annotated[AuthSession, Depends(require_account)]
) -> AuthSession:
    same_origin(request)
    provided = request.headers.get('x-csrf-token', '')
    if not hmac.compare_digest(provided.encode('utf-8'), session.csrf_token.encode('ascii')):
        raise HTTPException(403, 'Oturum doğrulanamadı. Sayfayı yenileyip tekrar dene.')
    return session


def clear_cookie(response: Response):
    response.delete_cookie(
        COOKIE, path='/api', httponly=True, secure=get_settings().auth_cookie_secure, samesite='lax'
    )


def start_session(db: Session, user: User, request: Request, response: Response) -> dict:
    response.headers['Cache-Control'] = 'no-store'
    old = request.cookies.get(COOKIE)
    if old:
        db.execute(delete(AuthSession).where(AuthSession.token_hash == digest(old)))
    token = secrets.token_urlsafe(32)
    csrf = secrets.token_urlsafe(32)
    db.add(
        AuthSession(
            token_hash=digest(token),
            user_id=user.id,
            csrf_token=csrf,
            expires_at=datetime.now(timezone.utc) + timedelta(seconds=SESSION_SECONDS),
        )
    )
    db.commit()
    response.set_cookie(
        COOKIE,
        token,
        max_age=SESSION_SECONDS,
        path='/api',
        httponly=True,
        secure=get_settings().auth_cookie_secure,
        samesite='lax',
    )
    return {'user': account(user), 'csrf_token': csrf}


@router.post(
    '/auth/register',
    response_model=RegistrationResult,
    status_code=201,
    dependencies=[Depends(same_origin)],
)
def register(
    data: RegisterInput, request: Request, response: Response, db: Database, tasks: BackgroundTasks
):
    throttle(db, f'register-ip:{request.client.host}', 10)
    email = str(data.email).lower()
    if db.scalar(select(User.id).where(User.email == email)) or db.scalar(
        select(Profile.user_id).where(Profile.username_key == data.username.lower())
    ):
        raise HTTPException(409, 'Bu e-posta veya kullanıcı adı zaten kullanılıyor.')
    user = User(email=email, password_hash=password_hasher.hash(data.password), role='user')
    user.profile = Profile(
        username=data.username, username_key=data.username.lower(), display_name=data.username
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, 'Bu e-posta veya kullanıcı adı zaten kullanılıyor.') from None
    response.headers['Cache-Control'] = 'no-store'
    if get_settings().mail_enabled:
        # Deferred import avoids a cycle between authentication and its recovery routes.
        from app.email_verification import deliver_verification

        tasks.add_task(deliver_verification, user.id, db.get_bind())
    return {'message': 'Hesabın oluşturuldu. Devam etmek için giriş yap.'}


@router.post('/auth/login', response_model=AuthResult, dependencies=[Depends(same_origin)])
def login(data: LoginInput, request: Request, response: Response, db: Database):
    email = str(data.email).lower()
    throttle(db, f'login-ip:{request.client.host}', 50)
    throttle(db, f'login-account:{email}', 10)
    user = db.scalar(select(User).where(User.email == email))
    valid = password_hasher.verify(
        data.password, user.password_hash if user and user.password_hash else DUMMY_HASH
    )
    if not valid or user is None or not user.is_active or not user.password_hash:
        raise HTTPException(401, 'E-posta veya şifre hatalı.')
    return start_session(db, user, request, response)


@router.get('/auth/me', response_model=AuthResult)
def me(response: Response, session: Annotated[AuthSession | None, Depends(current_session)]):
    response.headers['Cache-Control'] = 'no-store'
    if session is None:
        return {'user': None, 'csrf_token': None}
    return {'user': account(session.user), 'csrf_token': session.csrf_token}


@router.post('/auth/logout', status_code=204, dependencies=[Depends(same_origin)])
def logout(
    request: Request, db: Database, session: Annotated[AuthSession | None, Depends(current_session)]
):
    if session:
        provided = request.headers.get('x-csrf-token', '')
        if not hmac.compare_digest(provided.encode('utf-8'), session.csrf_token.encode('ascii')):
            raise HTTPException(403, 'Oturum doğrulanamadı. Sayfayı yenileyip tekrar dene.')
        db.delete(session)
        db.commit()
    response = Response(status_code=204)
    clear_cookie(response)
    return response


@router.get('/account', response_model=Account)
def own_account(response: Response, session: Annotated[AuthSession, Depends(require_account)]):
    response.headers['Cache-Control'] = 'no-store'
    return account(session.user)


@router.put('/account/profile', response_model=Account)
def save_profile(
    data: ProfileInput,
    response: Response,
    db: Database,
    session: Annotated[AuthSession, Depends(require_mutation)],
):
    response.headers['Cache-Control'] = 'no-store'
    session.user.profile.display_name = data.display_name
    session.user.profile.bio = data.bio
    db.commit()
    return account(session.user)
