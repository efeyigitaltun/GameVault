"""Google OIDC code flow. Provider credentials/tokens never reach the frontend."""

from base64 import urlsafe_b64encode
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import hmac
import logging
import re
import secrets
from typing import Annotated
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token
import httpx
from pydantic import ConfigDict, EmailStr, Field, TypeAdapter
import requests
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from starlette.datastructures import QueryParams

from app.auth import (
    Database,
    current_session,
    digest,
    require_mutation,
    same_origin,
    start_session,
    throttle,
)
from app.auth_models import (
    AuthSession,
    EmailVerificationToken,
    GoogleIdentity,
    GoogleLoginState,
    Profile,
    User,
)
from app.config import get_settings
from app.schemas import ApiModel

router = APIRouter(prefix='/api/auth/google', tags=['Google login'])
logger = logging.getLogger(__name__)
CALLBACK = '/api/auth/google/callback'
FLOW_COOKIE = 'gamevault_google_flow'
FLOW_PATH = '/api/auth/google'
FLOW_SECONDS = 600
TOKEN = re.compile(r'[A-Za-z0-9_-]{43}')
email_adapter = TypeAdapter(EmailStr)
Current = Annotated[AuthSession | None, Depends(current_session)]


class GoogleCallbackPrivacy:
    """Keep authorization codes/state out of Uvicorn's access and error URLs."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope['type'] == 'http' and scope['path'] == CALLBACK:
            scope['gamevault.google_query'] = QueryParams(scope.get('query_string', b''))
            scope['query_string'] = b''
        await self.app(scope, receive, send)


class StartInput(ApiModel):
    model_config = ConfigDict(extra='forbid', populate_by_name=True)
    next_path: str = Field(default='/', max_length=128)
    link: bool = False


def safe_next(value: str) -> str:
    allowed = {'/', '/kesfet', '/profil', '/kutuphanem', '/karakterim', '/yonetim'}
    return value if value in allowed or re.fullmatch(r'/oyun/[a-z0-9-]+', value) else '/'


def private(response: Response):
    response.headers['Cache-Control'] = 'no-store'
    response.headers['Referrer-Policy'] = 'no-referrer'


def finish(*, error: str | None = None, next_path='/', linked=False, linking=False):
    settings = get_settings()
    path = '/profil?google=linked' if linked else next_path
    if error:
        path = ('/profil?' if linking else '/giris?') + urlencode(
            {'google': error, 'sonraki': safe_next(next_path)}
        )
    response = RedirectResponse(settings.public_app_url + path, status_code=303)
    private(response)
    response.delete_cookie(
        FLOW_COOKIE,
        path=FLOW_PATH,
        httponly=True,
        secure=settings.auth_cookie_secure,
        samesite='lax',
    )
    return response


@router.get('')
def status(response: Response, db: Database, session: Current):
    private(response)
    linked = bool(
        session
        and db.scalar(
            select(GoogleIdentity.subject).where(GoogleIdentity.user_id == session.user_id)
        )
    )
    return {'enabled': get_settings().google_enabled, 'linked': linked}


@router.post('/start', dependencies=[Depends(same_origin)])
def start(data: StartInput, request: Request, response: Response, db: Database, session: Current):
    settings = get_settings()
    private(response)
    if not settings.google_enabled:
        raise HTTPException(
            503, 'Google ile giriş henüz yapılandırılmadı. E-posta ile devam edebilirsin.'
        )
    if request.headers.get('origin') != settings.public_app_url:
        raise HTTPException(
            409, f'Google ile giriş için {settings.public_app_url} adresinden devam et.'
        )
    throttle(db, f'google-start-ip:{request.client.host}', 20)
    if data.link:
        if session is None:
            raise HTTPException(401, 'Google hesabını bağlamak için önce giriş yap.')
        require_mutation(request, session)
        if db.scalar(
            select(GoogleIdentity.subject).where(GoogleIdentity.user_id == session.user_id)
        ):
            raise HTTPException(409, 'Hesabına zaten bir Google hesabı bağlı.')
    elif session is not None:
        raise HTTPException(
            409, 'Zaten giriş yaptın. Google hesabını Profil üzerinden bağlayabilirsin.'
        )
    now = datetime.now(timezone.utc)
    db.execute(delete(GoogleLoginState).where(GoogleLoginState.expires_at <= now))
    old_browser = request.cookies.get(FLOW_COOKIE, '')
    if TOKEN.fullmatch(old_browser):
        db.execute(
            delete(GoogleLoginState).where(GoogleLoginState.browser_hash == digest(old_browser))
        )
    state, browser, nonce = (secrets.token_urlsafe(32) for _ in range(3))
    verifier = secrets.token_urlsafe(64)
    challenge = (
        urlsafe_b64encode(sha256(verifier.encode('ascii')).digest()).rstrip(b'=').decode('ascii')
    )
    db.add(
        GoogleLoginState(
            state_hash=digest(state),
            browser_hash=digest(browser),
            nonce_hash=digest(nonce),
            code_verifier=verifier,
            next_path=safe_next(data.next_path),
            link_user_id=session.user_id if data.link else None,
            session_hash=session.token_hash if data.link else None,
            expires_at=now + timedelta(seconds=FLOW_SECONDS),
        )
    )
    db.commit()
    response.set_cookie(
        FLOW_COOKIE,
        browser,
        max_age=FLOW_SECONDS,
        path=FLOW_PATH,
        httponly=True,
        secure=settings.auth_cookie_secure,
        samesite='lax',
    )
    params = {
        'client_id': settings.google_client_id,
        'redirect_uri': settings.public_app_url + CALLBACK,
        'response_type': 'code',
        'scope': 'openid email',
        'state': state,
        'nonce': nonce,
        'code_challenge': challenge,
        'code_challenge_method': 'S256',
        'prompt': 'select_account',
    }
    return {'url': 'https://accounts.google.com/o/oauth2/v2/auth?' + urlencode(params)}


def exchange_code(code: str, verifier: str) -> dict:
    settings = get_settings()
    # No offline access/refresh token requested. Access and ID tokens are not stored.
    with httpx.Client(timeout=10, follow_redirects=False) as client:
        result = client.post(
            'https://oauth2.googleapis.com/token',
            data={
                'code': code,
                'client_id': settings.google_client_id,
                'client_secret': settings.google_client_secret.get_secret_value(),
                'redirect_uri': settings.public_app_url + CALLBACK,
                'grant_type': 'authorization_code',
                'code_verifier': verifier,
            },
        )
        result.raise_for_status()
        payload = result.json()
    token = payload.get('id_token') if isinstance(payload, dict) else None
    if not isinstance(token, str) or not 1 <= len(token) <= 16384:
        raise ValueError('Missing identity token')
    with requests.Session() as session:
        transport = GoogleRequest(session=session)

        def bounded_request(*args, **kwargs):
            kwargs['timeout'] = 10
            return transport(*args, **kwargs)

        # Official verifier checks Google signature, audience, issuer, iat and expiry.
        claims = id_token.verify_oauth2_token(
            token, bounded_request, audience=settings.google_client_id
        )
    if claims.get('azp', settings.google_client_id) != settings.google_client_id:
        raise ValueError('Unexpected authorized presenter')
    return claims


def checked_claims(claims: dict, nonce_hash: str) -> tuple[str, str]:
    if not isinstance(claims, dict) or claims.get('email_verified') is not True:
        raise ValueError('Unverified email')
    subject, nonce = claims.get('sub'), claims.get('nonce')
    if (
        not isinstance(subject, str)
        or not re.fullmatch(r'[\x21-\x7e]{1,255}', subject)
        or not isinstance(nonce, str)
        or len(nonce) > 128
        or not hmac.compare_digest(digest(nonce), nonce_hash)
    ):
        raise ValueError('Invalid identity claims')
    email = str(email_adapter.validate_python(claims.get('email'))).lower()
    return subject, email


@router.get('/callback', include_in_schema=False)
def callback(request: Request, db: Database, session: Current):
    if not get_settings().google_enabled:
        return finish(error='unavailable')
    throttle(db, f'google-callback-ip:{request.client.host}', 50)
    query = request.scope.get('gamevault.google_query', QueryParams())
    state, browser = query.get('state', ''), request.cookies.get(FLOW_COOKIE, '')
    if (
        not TOKEN.fullmatch(state)
        or not TOKEN.fullmatch(browser)
        or any(len(query.getlist(key)) > 1 for key in ('state', 'code', 'error'))
    ):
        return finish(error='expired')
    # DELETE RETURNING atomically consumes the browser-bound transaction before any network call.
    flow = db.execute(
        delete(GoogleLoginState)
        .where(
            GoogleLoginState.state_hash == digest(state),
            GoogleLoginState.browser_hash == digest(browser),
            GoogleLoginState.expires_at > datetime.now(timezone.utc),
        )
        .returning(*GoogleLoginState.__table__.c)
    ).one_or_none()
    db.commit()
    if flow is None:
        return finish(error='expired')
    next_path = flow.next_path

    def failure(error):
        return finish(error=error, next_path=next_path, linking=flow.link_user_id is not None)

    if query.get('error'):
        return failure('cancelled' if query['error'] == 'access_denied' else 'failed')
    code = query.get('code', '')
    if not 1 <= len(code) <= 4096:
        return failure('failed')
    try:
        subject, email = checked_claims(exchange_code(code, flow.code_verifier), flow.nonce_hash)
    except (
        ValueError,
        KeyError,
        GoogleAuthError,
        httpx.HTTPError,
        requests.RequestException,
    ) as error:
        logger.warning('Google authentication failed (%s)', type(error).__name__)
        return failure('failed')
    identity = db.get(GoogleIdentity, subject)
    if flow.link_user_id is not None:
        if (
            not session
            or session.user_id != flow.link_user_id
            or session.token_hash != flow.session_hash
        ):
            return failure('link_session')
        user = db.scalar(
            select(User)
            .where(User.id == flow.link_user_id)
            .with_for_update(of=User)
            .execution_options(populate_existing=True)
        )
        live_session = db.scalar(
            select(AuthSession.token_hash)
            .where(
                AuthSession.token_hash == flow.session_hash,
                AuthSession.expires_at > datetime.now(timezone.utc),
            )
            .with_for_update()
        )
        if not user or not user.is_active or not live_session:
            return failure('link_session')
        if user.email != email:
            return failure('link_email')
        if (identity and identity.user_id != user.id) or db.scalar(
            select(GoogleIdentity.subject).where(
                GoogleIdentity.user_id == user.id, GoogleIdentity.subject != subject
            )
        ):
            return failure('conflict')
        if not identity:
            db.add(GoogleIdentity(subject=subject, user_id=user.id))
        user.is_email_verified = True
        db.execute(delete(EmailVerificationToken).where(EmailVerificationToken.user_id == user.id))
        response = finish(linked=True)
    else:
        if session:
            # A different tab may have signed in after this flow began. Never switch it.
            return finish(next_path=next_path)
        if identity:
            user = db.scalar(
                select(User)
                .where(User.id == identity.user_id)
                .with_for_update(of=User)
                .execution_options(populate_existing=True)
            )
            if not user or not user.is_active:
                return finish(error='failed', next_path=next_path)
        else:
            if db.scalar(select(User.id).where(User.email == email)):
                return finish(error='existing_account', next_path=next_path)
            username = 'Oyuncu_' + secrets.token_hex(6)
            user = User(email=email, is_email_verified=True, role='user')
            user.profile = Profile(
                username=username, username_key=username.lower(), display_name=username
            )
            db.add(user)
            try:
                db.flush()
            except IntegrityError:
                db.rollback()
                return finish(error='conflict', next_path=next_path)
            db.add(GoogleIdentity(subject=subject, user_id=user.id))
        response = finish(next_path=next_path)
    try:
        if flow.link_user_id is not None:
            db.commit()
        else:
            start_session(db, user, request, response)
    except IntegrityError:
        db.rollback()
        return failure('conflict')
    return response
