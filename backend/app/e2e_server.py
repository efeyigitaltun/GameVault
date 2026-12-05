"""Run browser tests against a disposable PostgreSQL schema."""

import os
import json
from base64 import urlsafe_b64decode
from pathlib import Path
import re
import sys

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session
import uvicorn

from app.config import get_settings
from app.database import get_session
from app.main import create_app
from app.seed import seed_demo
from app.auth import password_hasher
from app.auth_models import Profile, User


def checked_schema(value: str) -> str:
    if not re.fullmatch(r'test_gamevault_[a-f0-9]{32}', value):
        raise ValueError('Only a generated test schema is allowed.')
    return value


def cleanup(schema: str):
    schema = checked_schema(schema)
    engine = create_engine(get_settings().database_url)
    try:
        with engine.begin() as connection:
            connection.execute(text("SET LOCAL lock_timeout = '5s'"))
            connection.execute(text(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE'))
    finally:
        engine.dispose()


def main():
    if len(sys.argv) == 3 and sys.argv[1] == 'cleanup':
        cleanup(sys.argv[2])
        return
    schema = checked_schema(os.environ['GAMEVAULT_E2E_SCHEMA'])
    admin = create_engine(get_settings().database_url)
    with admin.begin() as connection:
        connection.execute(text(f'CREATE SCHEMA "{schema}"'))
    admin.dispose()
    engine = create_engine(
        get_settings().database_url, connect_args={'options': f'-csearch_path={schema}'}
    )
    try:
        config = Config(str(Path(__file__).resolve().parents[1] / 'alembic.ini'))
        with engine.begin() as connection:
            config.attributes['connection'] = connection
            command.upgrade(config, 'head')
        with Session(engine) as session, session.begin():
            seed_demo(session)
            # Known credentials exist ONLY in this disposable, checked test schema.
            manager = User(
                email='catalog-admin@example.com',
                role='admin',
                password_hash=password_hasher.hash('Disposable admin test passphrase!'),
            )
            manager.profile = Profile(
                username='CatalogAdmin',
                username_key='catalogadmin',
                display_name='Katalog Yöneticisi',
            )
            session.add(manager)
            recovery_user = User(
                email=f'recovery-{schema[-12:]}@example.com',
                password_hash=password_hasher.hash('Disposable recovery old passphrase!'),
            )
            recovery_user.profile = Profile(
                username='RecoveryDemo',
                username_key='recoverydemo',
                display_name='Şifre Yenileme Testi',
            )
            session.add(recovery_user)
            verification_user = User(
                email=f'verify-{schema[-12:]}@example.com',
                password_hash=password_hasher.hash('Disposable verification passphrase!'),
            )
            verification_user.profile = Profile(
                username='VerifyDemo',
                username_key='verifydemo',
                display_name='E-posta Doğrulama Testi',
            )
            session.add(verification_user)
            google_user = User(
                email=f'google-link-{schema[-12:]}@example.com',
                password_hash=password_hasher.hash('Disposable Google link passphrase!'),
            )
            google_user.profile = Profile(
                username='GoogleLinkDemo',
                username_key='googlelinkdemo',
                display_name='Google Bağlantı Testi',
            )
            session.add(google_user)
        app = create_app()

        # Only this disposable-schema test server replaces the external provider.
        # Production create_app() has no mock OAuth endpoint, flag or token bypass.
        from app import google_login

        if get_settings().google_client_id != 'gamevault-e2e.apps.googleusercontent.com':
            raise ValueError('Browser tests require the disposable Google client ID.')

        def google_test_exchange(code, _verifier):
            data = json.loads(urlsafe_b64decode(code + '=' * (-len(code) % 4)))
            choice = data['choice']
            if choice not in ('new', 'link', 'wrong_email') or not re.fullmatch(
                r'[A-Za-z0-9_-]{43}', data['nonce']
            ):
                raise ValueError('Invalid test provider response')
            email = (
                f'google-link-{schema[-12:]}@example.com'
                if choice == 'link'
                else f'google-new-{schema[-12:]}@example.com'
            )
            return {
                'sub': f'e2e-{choice}-{schema[-12:]}',
                'email': email,
                'email_verified': True,
                'nonce': data['nonce'],
            }

        google_login.exchange_code = google_test_exchange

        def test_session():
            with Session(engine) as session:
                yield session

        app.dependency_overrides[get_session] = test_session
        uvicorn.run(app, host='127.0.0.1', port=8766, proxy_headers=False)
    finally:
        engine.dispose()
        cleanup(schema)


if __name__ == '__main__':
    main()
