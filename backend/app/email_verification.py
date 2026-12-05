"""Explicit, single-use proof of ownership of the account's current email."""

from datetime import datetime, timedelta, timezone
import logging
import secrets
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.auth import Database, RegistrationResult, digest, require_mutation, same_origin, throttle
from app.auth_models import AuthSession, EmailVerificationToken, User
from app.config import get_settings
from app.mailer import send_mail
from app.schemas import ApiModel

logger = logging.getLogger(__name__)
router = APIRouter(prefix='/api', tags=['Email verification'])
INVALID_LINK = (
    'Bu bağlantı geçersiz, kullanılmış veya süresi dolmuş. Profilinden yeni bir bağlantı iste.'
)


class VerificationInput(BaseModel):
    model_config = ConfigDict(extra='forbid')
    token: str = Field(pattern=r'^[a-zA-Z0-9_-]{43}$')


class VerificationRequestResult(ApiModel):
    message: str
    is_email_verified: bool


def deliver_verification(user_id, engine):
    try:
        with Session(engine) as db, db.begin():
            user = db.scalar(select(User).where(User.id == user_id).with_for_update(of=User))
            if not user or not user.is_active or user.is_email_verified:
                return
            token = secrets.token_urlsafe(32)
            record = db.get(EmailVerificationToken, user.id)
            if record is None:
                record = EmailVerificationToken(user_id=user.id)
                db.add(record)
            record.email = user.email
            record.token_hash = digest(token)
            record.expires_at = datetime.now(timezone.utc) + timedelta(hours=24)
            link = f'{get_settings().public_app_url}/eposta-dogrula#token={token}'
            send_mail(
                user.email,
                'GameVault e-posta doğrulama',
                'GameVault hesabındaki e-posta adresini doğrulamak için bağlantıyı aç ve '
                '“E-postamı doğrula” düğmesine bas:\n\n'
                + link
                + '\n\nBağlantı 24 saat geçerlidir ve bir kez kullanılabilir. '
                'Yeni bir bağlantı istediğinde önceki bağlantı geçersiz olur.\n'
                'Bu hesabı sen oluşturmadıysan bu e-postayı yok sayabilirsin.',
            )
            # A failed send rolls back replacement and keeps an older valid link.
    except Exception as error:
        logger.warning('Email verification delivery failed (%s)', type(error).__name__)


@router.post(
    '/account/email-verification', response_model=VerificationRequestResult, status_code=202
)
def request_verification(
    request: Request,
    response: Response,
    db: Database,
    tasks: BackgroundTasks,
    owner: Annotated[AuthSession, Depends(require_mutation)],
):
    response.headers['Cache-Control'] = 'no-store'
    if owner.user.is_email_verified:
        response.status_code = 200
        return {'message': 'E-posta adresin zaten doğrulanmış.', 'is_email_verified': True}
    throttle(db, f'verification-request-ip:{request.client.host}', 20)
    throttle(db, f'verification-request-user:{owner.user_id}', 3)
    if not get_settings().mail_enabled:
        raise HTTPException(
            503,
            'E-posta hizmeti henüz hazır değil. Biraz sonra tekrar dene.',
            headers={'Cache-Control': 'no-store'},
        )
    tasks.add_task(deliver_verification, owner.user_id, db.get_bind())
    return {
        'message': 'Bağlantı isteğin alındı. Gelen kutunu kontrol et. Bağlantı 24 saat geçerlidir.',
        'is_email_verified': False,
    }


@router.post(
    '/auth/verify-email', response_model=RegistrationResult, dependencies=[Depends(same_origin)]
)
def verify_email(data: VerificationInput, request: Request, response: Response, db: Database):
    response.headers['Cache-Control'] = 'no-store'
    throttle(db, f'verification-submit-ip:{request.client.host}', 20)
    record = db.scalar(
        select(EmailVerificationToken).where(
            EmailVerificationToken.token_hash == digest(data.token)
        )
    )
    if record is None:
        raise HTTPException(400, INVALID_LINK, headers={'Cache-Control': 'no-store'})
    user = db.scalar(select(User).where(User.id == record.user_id).with_for_update(of=User))
    valid = db.scalar(
        select(EmailVerificationToken)
        .where(
            EmailVerificationToken.user_id == record.user_id,
            EmailVerificationToken.token_hash == digest(data.token),
            EmailVerificationToken.expires_at > datetime.now(timezone.utc),
        )
        .execution_options(populate_existing=True)
    )
    if (
        not valid
        or not user
        or not user.is_active
        or user.is_email_verified
        or user.email != valid.email
    ):
        raise HTTPException(400, INVALID_LINK, headers={'Cache-Control': 'no-store'})
    user.is_email_verified = True
    db.execute(delete(EmailVerificationToken).where(EmailVerificationToken.user_id == user.id))
    db.commit()
    # This proves only email ownership: do not sign in, switch accounts or change cookies.
    return {'message': 'E-posta adresin doğrulandı. Hesabına devam edebilirsin.'}
