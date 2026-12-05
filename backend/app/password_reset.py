"""Email recovery without account enumeration or automatic sign-in."""

from datetime import datetime, timedelta, timezone
import logging
import secrets

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.auth import (
    Database,
    RegistrationResult,
    clear_cookie,
    digest,
    password_hasher,
    same_origin,
    throttle,
)
from app.auth_models import AuthSession, PasswordResetToken, User
from app.config import get_settings
from app.mailer import send_mail

logger = logging.getLogger(__name__)
router = APIRouter(
    prefix='/api/auth', tags=['Password recovery'], dependencies=[Depends(same_origin)]
)
REQUEST_MESSAGE = 'Bu e-posta ile kayıtlı bir hesap varsa şifre yenileme bağlantısı gönderilecek. Gelen kutunu kontrol et.'
INVALID_MESSAGE = 'Bu bağlantı geçersiz veya süresi dolmuş. Yeni bir bağlantı iste.'


class ResetRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    email: EmailStr

    @field_validator('email', mode='before')
    @classmethod
    def normalized(cls, value):
        return value.strip().lower() if isinstance(value, str) else value


class ResetPassword(BaseModel):
    model_config = ConfigDict(extra='forbid')
    token: str = Field(pattern=r'^[a-zA-Z0-9_-]{43}$')
    password: str = Field(min_length=15, max_length=128)


def deliver_reset(email, engine):
    # SMTP/account lookup happens after the identical public response is prepared.
    # Use a separate session on the injected engine (including isolated test schemas).
    try:
        with Session(engine) as db, db.begin():
            user = db.scalar(select(User).where(User.email == email).with_for_update(of=User))
            if not user or not user.is_active or not user.password_hash:
                return
            now = datetime.now(timezone.utc)
            token = secrets.token_urlsafe(32)
            record = db.get(PasswordResetToken, user.id)
            if record is None:
                record = PasswordResetToken(user_id=user.id)
                db.add(record)
            record.token_hash = digest(token)
            record.expires_at = now + timedelta(minutes=15)
            # Fragment is not included in HTTP access logs or Referer headers.
            link = f'{get_settings().public_app_url}/sifre-yenile#token={token}'
            send_mail(
                user.email,
                'GameVault şifre yenileme',
                'Şifreni yenilemek için aşağıdaki bağlantıyı aç:\n\n'
                + link
                + '\n\nBağlantı 15 dakika geçerlidir ve bir kez kullanılabilir. '
                'Yeni bağlantı istediğinde önceki bağlantı geçersiz olur.\n'
                'Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin. Şifren değişmez.',
            )
            # Failed SMTP rolls back replacement, so the previous link stays usable.
    except Exception as error:
        logger.warning('Password recovery delivery failed (%s)', type(error).__name__)


def deliver_changed_notice(email):
    try:
        send_mail(
            email,
            'GameVault şifren değiştirildi',
            'Hesabının şifresi değiştirildi ve eski oturumların kapatıldı. '
            'Yeni şifrenle giriş yapabilirsin.\n'
            'Bu işlemi sen yapmadıysan giriş ekranından yeni bir şifre yenileme bağlantısı iste.',
        )
    except Exception as error:
        logger.warning('Password change notification failed (%s)', type(error).__name__)


@router.post('/forgot-password', response_model=RegistrationResult, status_code=202)
def forgot_password(
    data: ResetRequest, request: Request, response: Response, db: Database, tasks: BackgroundTasks
):
    response.headers['Cache-Control'] = 'no-store'
    throttle(db, f'reset-request-ip:{request.client.host}', 20)
    throttle(db, f'reset-request-email:{str(data.email).lower()}', 3)
    if not get_settings().mail_enabled:
        raise HTTPException(
            503,
            'E-posta hizmeti henüz hazır değil. Biraz sonra tekrar dene.',
            headers={'Cache-Control': 'no-store'},
        )
    tasks.add_task(deliver_reset, str(data.email).lower(), db.get_bind())
    return {'message': REQUEST_MESSAGE}


@router.post('/reset-password', response_model=RegistrationResult)
def reset_password(
    data: ResetPassword, request: Request, response: Response, db: Database, tasks: BackgroundTasks
):
    response.headers['Cache-Control'] = 'no-store'
    throttle(db, f'reset-submit-ip:{request.client.host}', 20)
    record = db.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == digest(data.token))
    )
    if record is None:
        raise HTTPException(400, INVALID_MESSAGE, headers={'Cache-Control': 'no-store'})
    user = db.scalar(select(User).where(User.id == record.user_id).with_for_update(of=User))
    # Issuing/redeeming links share the user row lock. Recheck after waiting.
    valid = db.scalar(
        select(PasswordResetToken).where(
            PasswordResetToken.user_id == record.user_id,
            PasswordResetToken.token_hash == digest(data.token),
            PasswordResetToken.expires_at > datetime.now(timezone.utc),
        )
    )
    if not valid or not user or not user.is_active or not user.password_hash:
        raise HTTPException(400, INVALID_MESSAGE, headers={'Cache-Control': 'no-store'})
    user.password_hash = password_hasher.hash(data.password)
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
    db.execute(delete(PasswordResetToken).where(PasswordResetToken.user_id == user.id))
    db.commit()
    clear_cookie(response)
    tasks.add_task(deliver_changed_notice, user.email)
    return {'message': 'Şifren yenilendi. Yeni şifrenle giriş yap.'}
