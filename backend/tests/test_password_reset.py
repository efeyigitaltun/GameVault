from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlsplit
import smtplib

from pydantic import ValidationError
import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import COOKIE, digest, password_hasher
from app.auth_models import AuthSession, PasswordResetToken, User
from app.config import Settings, get_settings
from app.password_reset import REQUEST_MESSAGE
from account_helpers import register_and_login

ORIGIN = {'Origin': 'http://127.0.0.1:5173'}
OLD = 'Original safe passphrase 2026!'
NEW = 'Replacement safe passphrase 2026!'


@pytest.fixture
def mailbox(monkeypatch):
    settings = get_settings().model_copy(update={'mail_host': '127.0.0.1', 'public_app_url': 'http://127.0.0.1:5173'})
    monkeypatch.setattr('app.password_reset.get_settings', lambda: settings)
    messages = []
    monkeypatch.setattr('app.password_reset.send_mail', lambda to, subject, body: messages.append((to, subject, body)))
    return messages


def create(client):
    return register_and_login(client, json={'email': 'recover@example.com', 'username': 'RecoveryPlayer', 'password': OLD}, headers=ORIGIN)


def request(client, email='recover@example.com'):
    return client.post('/api/auth/forgot-password', json={'email': email}, headers=ORIGIN)


def token(mailbox):
    link = next(line for line in mailbox[-1][2].splitlines() if '/sifre-yenile#' in line)
    return parse_qs(urlsplit(link).fragment)['token'][0]


def reset(client, value, password=NEW):
    return client.post('/api/auth/reset-password', json={'token': value, 'password': password}, headers=ORIGIN)


def test_generic_request_and_only_hash_is_stored(catalog, mailbox):
    client, engine, _ = catalog
    create(client)
    session_cookie = client.cookies.get(COOKIE)
    known, missing = request(client, ' RECOVER@EXAMPLE.COM '), request(client, 'missing@example.com')
    assert known.status_code == missing.status_code == 202
    assert known.json() == missing.json() == {'message': REQUEST_MESSAGE}
    assert known.headers['cache-control'] == 'no-store'
    assert 'set-cookie' not in known.headers
    assert len(mailbox) == 1
    value = token(mailbox)
    assert value not in known.text and 'token' not in known.json()
    assert mailbox[0][0] == 'recover@example.com'
    assert 'http://127.0.0.1:5173/sifre-yenile#token=' in mailbox[0][2]
    with Session(engine) as db:
        saved = db.scalar(select(PasswordResetToken))
        assert saved.token_hash == digest(value) and saved.token_hash != value
        assert timedelta(minutes=14) < saved.expires_at - datetime.now(timezone.utc) <= timedelta(minutes=15)
        assert db.scalar(select(func.count()).select_from(AuthSession)) == 1
    assert client.cookies.get(COOKIE) == session_cookie
    assert client.get('/api/account').status_code == 200


def test_reset_revokes_all_sessions_and_requires_explicit_login(catalog, mailbox):
    client, engine, _ = catalog
    create(client)
    old_cookie = client.cookies.get(COOKIE)
    with Session(engine) as db, db.begin():
        user = db.scalar(select(User))
        db.add(AuthSession(token_hash=digest('another-device'), user_id=user.id, csrf_token='another-csrf',
                           expires_at=datetime.now(timezone.utc) + timedelta(days=1)))
    request(client)
    value = token(mailbox)
    result = reset(client, value)
    assert result.status_code == 200 and 'Şifren yenilendi' in result.json()['message']
    assert client.get('/api/auth/me').json()['user'] is None
    assert client.get('/api/account', headers={'Cookie': f'{COOKIE}={old_cookie}'}).status_code == 401
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(AuthSession)) == 0
        assert db.scalar(select(func.count()).select_from(PasswordResetToken)) == 0
        user = db.scalar(select(User))
        assert password_hasher.verify(NEW, user.password_hash)
        assert not user.is_email_verified
    assert reset(client, value).status_code == 400
    assert client.post('/api/auth/login', json={'email': 'recover@example.com', 'password': OLD}, headers=ORIGIN).status_code == 401
    assert client.post('/api/auth/login', json={'email': 'recover@example.com', 'password': NEW}, headers=ORIGIN).status_code == 200
    assert len(mailbox) == 2 and NEW not in mailbox[-1][2]


def test_resend_invalidates_old_link_and_failure_preserves_previous(catalog, mailbox, monkeypatch, caplog):
    client, _, _ = catalog
    create(client)
    request(client)
    first = token(mailbox)
    request(client)
    second = token(mailbox)
    assert first != second and reset(client, first).status_code == 400
    def fail(*_):
        raise smtplib.SMTPException('sensitive-smtp-details')
    monkeypatch.setattr('app.password_reset.send_mail', fail)
    assert request(client).status_code == 202
    assert 'sensitive-smtp-details' not in caplog.text
    assert reset(client, second).status_code == 200


@pytest.mark.parametrize('case', ['expired', 'inactive', 'no_local_password'])
def test_unusable_links_do_not_change_password(catalog, mailbox, case):
    client, engine, _ = catalog
    create(client)
    request(client)
    value = token(mailbox)
    with Session(engine) as db, db.begin():
        user = db.scalar(select(User))
        before = user.password_hash
        if case == 'expired':
            db.scalar(select(PasswordResetToken)).expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        if case == 'inactive':
            user.is_active = False
        if case == 'no_local_password':
            user.password_hash = None
    assert reset(client, value).status_code == 400
    with Session(engine) as db:
        assert db.scalar(select(User)).password_hash == (None if case == 'no_local_password' else before)


@pytest.mark.parametrize('case', ['inactive', 'no_local_password'])
def test_ineligible_accounts_get_same_request_response_without_mail(catalog, mailbox, case):
    client, engine, _ = catalog
    create(client)
    with Session(engine) as db, db.begin():
        user = db.scalar(select(User))
        if case == 'inactive':
            user.is_active = False
        else:
            user.password_hash = None
    assert request(client).json() == {'message': REQUEST_MESSAGE}
    assert not mailbox


def test_two_concurrent_redemptions_only_one_succeeds(catalog, mailbox):
    client, _, _ = catalog
    create(client)
    request(client)
    value = token(mailbox)
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda _: reset(client, value).status_code, range(2)))
    assert sorted(responses) == [200, 400]


def test_origin_validation_and_password_validation_do_not_leak_input(catalog, mailbox):
    client, _, _ = catalog
    create(client)
    assert client.post('/api/auth/forgot-password', json={'email': 'recover@example.com'}).status_code == 403
    assert client.post('/api/auth/forgot-password', json={'email': 'recover@example.com'}, headers={'Origin': 'https://evil.example'}).status_code == 403
    assert request(client, 'not-an-email').status_code == 422
    request(client)
    value = token(mailbox)
    assert client.post('/api/auth/reset-password', json={'token': value, 'password': NEW}).status_code == 403
    for password in ['too short', 'a' * 129]:
        response = reset(client, value, password)
        assert response.status_code == 422 and password not in response.text and value not in response.text
    result = client.post('/api/auth/reset-password', json={'token': value, 'password': NEW, 'userId': 123}, headers=ORIGIN)
    assert result.status_code == 422
    assert reset(client, value).status_code == 200


def test_request_throttle_applies_to_unknown_addresses_too(catalog, mailbox):
    client, _, _ = catalog
    for _ in range(3):
        assert request(client, 'missing@example.com').status_code == 202
    response = request(client, 'missing@example.com')
    assert response.status_code == 429 and int(response.headers['retry-after']) > 0
    assert not mailbox


def test_unconfigured_mail_service_never_claims_it_sent_a_message(catalog, mailbox, monkeypatch):
    client, _, _ = catalog
    monkeypatch.setattr('app.password_reset.get_settings', lambda: get_settings().model_copy(update={'mail_host': ''}))
    assert request(client).status_code == request(client, 'missing@example.com').status_code == 503
    assert not mailbox


def test_recovery_configuration_requires_fixed_origin_and_production_tls():
    for url in ['https://evil.example/path', 'https://name:password@app.example', 'https://app.example?token=x', 'javascript:alert(1)']:
        with pytest.raises(ValidationError):
            Settings(postgres_password='test-only', public_app_url=url)
    with pytest.raises(ValidationError):
        Settings(postgres_password='test-only', mail_username='user', mail_security='none')
    with pytest.raises(ValidationError):
        Settings(postgres_password='test-only', app_env='production', auth_cookie_secure=True,
                 auth_allowed_origins='https://app.example', public_app_url='https://app.example', mail_host='smtp.example', mail_security='none')
