from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlsplit
import smtplib

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import COOKIE, digest
from app.auth_models import AuthSession, EmailVerificationToken, User
from app.config import get_settings
from account_helpers import register_and_login

ORIGIN = {'Origin': 'http://127.0.0.1:5173'}
PASSWORD = 'Email verification test passphrase!'


@pytest.fixture
def mailbox(monkeypatch):
    settings = get_settings().model_copy(update={'mail_host': '127.0.0.1', 'public_app_url': 'http://127.0.0.1:5173'})
    monkeypatch.setattr('app.auth.get_settings', lambda: settings)
    monkeypatch.setattr('app.email_verification.get_settings', lambda: settings)
    messages = []
    monkeypatch.setattr('app.email_verification.send_mail', lambda to, subject, body: messages.append((to, subject, body)))
    return messages


def create(client, *, email='verify@example.com', username='VerifyPlayer'):
    return register_and_login(client, json={'email': email, 'username': username, 'password': PASSWORD}, headers=ORIGIN)


def token(mailbox):
    link = next(line for line in mailbox[-1][2].splitlines() if '/eposta-dogrula#token=' in line)
    return parse_qs(urlsplit(link).fragment)['token'][0]


def resend(client):
    csrf = client.get('/api/auth/me').json()['csrfToken']
    return client.post('/api/account/email-verification', headers={**ORIGIN, 'X-CSRF-Token': csrf})


def verify(client, value):
    return client.post('/api/auth/verify-email', json={'token': value}, headers=ORIGIN)


def test_registration_requests_mail_but_does_not_log_in_or_verify(catalog, mailbox):
    client, engine, _ = catalog
    r = client.post('/api/auth/register', json={'email': 'verify@example.com', 'username': 'VerifyPlayer', 'password': PASSWORD}, headers=ORIGIN)
    assert r.status_code == 201 and 'set-cookie' not in r.headers
    assert client.get('/api/auth/me').json()['user'] is None
    assert len(mailbox) == 1 and mailbox[0][0] == 'verify@example.com'
    value = token(mailbox)
    assert value not in r.text
    with Session(engine) as db:
        user = db.scalar(select(User))
        saved = db.get(EmailVerificationToken, user.id)
        assert not user.is_email_verified and saved.email == user.email
        assert saved.token_hash == digest(value) and saved.token_hash != value
        assert timedelta(hours=23) < saved.expires_at - datetime.now(timezone.utc) <= timedelta(hours=24)


def test_verify_updates_owner_preserves_session_and_rejects_replay(catalog, mailbox):
    client, engine, _ = catalog
    create(client)
    value = token(mailbox)
    old_cookie = client.cookies.get(COOKIE)
    before = client.get('/api/account').json()
    r = verify(client, value)
    assert r.status_code == 200 and r.headers['cache-control'] == 'no-store'
    assert 'set-cookie' not in r.headers and client.cookies.get(COOKIE) == old_cookie
    after = client.get('/api/account').json()
    assert after == {**before, 'isEmailVerified': True}
    assert client.get('/api/auth/me').json()['user']['isEmailVerified']
    assert verify(client, value).status_code == 400
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(EmailVerificationToken)) == 0
        assert db.scalar(select(func.count()).select_from(AuthSession)) == 1


def test_bearer_link_never_signs_in_or_switches_current_account(catalog, mailbox):
    client, engine, _ = catalog
    create(client)
    first_token = token(mailbox)
    create(client, email='other@example.com', username='OtherPlayer')
    cookie = client.cookies.get(COOKIE)
    assert verify(client, first_token).status_code == 200
    me = client.get('/api/auth/me').json()['user']
    assert me['email'] == 'other@example.com' and not me['isEmailVerified']
    assert client.cookies.get(COOKIE) == cookie
    second_token = token(mailbox)
    client.cookies.clear()
    assert verify(client, second_token).status_code == 200
    assert client.get('/api/auth/me').json()['user'] is None
    with Session(engine) as db:
        assert all(u.is_email_verified for u in db.scalars(select(User)).all())


@pytest.mark.parametrize('case', ['expired', 'inactive', 'email_changed'])
def test_invalidated_links_cannot_verify_an_account(catalog, mailbox, case):
    client, engine, _ = catalog
    create(client)
    value = token(mailbox)
    with Session(engine) as db, db.begin():
        user = db.scalar(select(User))
        if case == 'expired':
            db.get(EmailVerificationToken, user.id).expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        elif case == 'inactive':
            user.is_active = False
        else:
            user.email = 'new-address@example.com'
    assert verify(client, value).status_code == 400
    with Session(engine) as db:
        assert not db.scalar(select(User)).is_email_verified


def test_resend_replaces_link_but_failed_smtp_keeps_previous(catalog, mailbox, monkeypatch, caplog):
    client, _, _ = catalog
    create(client)
    old = token(mailbox)
    r = resend(client)
    assert r.status_code == 202 and not r.json()['isEmailVerified']
    assert r.headers['cache-control'] == 'no-store'
    current = token(mailbox)
    assert old != current and verify(client, old).status_code == 400
    def fail(*_):
        raise smtplib.SMTPException('sensitive-smtp-information')
    monkeypatch.setattr('app.email_verification.send_mail', fail)
    assert resend(client).status_code == 202
    assert 'sensitive-smtp-information' not in caplog.text
    assert verify(client, current).status_code == 200


def test_request_requires_session_origin_csrf_and_uses_current_account_only(catalog, mailbox):
    client, _, _ = catalog
    assert client.post('/api/account/email-verification', headers=ORIGIN).status_code == 401
    create(client)
    csrf = client.get('/api/auth/me').json()['csrfToken']
    assert client.post('/api/account/email-verification', headers=ORIGIN).status_code == 403
    assert client.post('/api/account/email-verification', headers={'X-CSRF-Token': csrf}).status_code == 403
    assert client.post('/api/account/email-verification', headers={'Origin': 'https://evil.example', 'X-CSRF-Token': csrf}).status_code == 403
    r = client.post('/api/account/email-verification', json={'email': 'attacker@example.com', 'userId': 999}, headers={**ORIGIN, 'X-CSRF-Token': csrf})
    assert r.status_code == 202 and mailbox[-1][0] == 'verify@example.com'


def test_verified_account_does_not_send_again(catalog, mailbox):
    client, _, _ = catalog
    create(client)
    assert verify(client, token(mailbox)).status_code == 200
    count = len(mailbox)
    for _ in range(4):
        r = resend(client)
        assert r.status_code == 200 and r.json()['isEmailVerified']
    assert len(mailbox) == count


def test_rate_limit_and_unconfigured_mail_are_honest(catalog, mailbox, monkeypatch):
    client, _, _ = catalog
    create(client)
    monkeypatch.setattr('app.email_verification.get_settings', lambda: get_settings().model_copy(update={'mail_host': ''}))
    assert resend(client).status_code == 503
    monkeypatch.setattr('app.email_verification.get_settings', lambda: get_settings().model_copy(update={'mail_host': '127.0.0.1'}))
    assert resend(client).status_code == 202
    assert resend(client).status_code == 202
    r = resend(client)
    assert r.status_code == 429 and int(r.headers['retry-after']) > 0


def test_token_purpose_isolation_and_validation(catalog, mailbox, monkeypatch):
    client, _, _ = catalog
    create(client)
    verification_token = token(mailbox)
    r = client.post('/api/auth/reset-password', json={'token': verification_token, 'password': PASSWORD}, headers=ORIGIN)
    assert r.status_code == 400
    reset_mails = []
    monkeypatch.setattr('app.password_reset.send_mail', lambda to, subject, body: reset_mails.append(body))
    monkeypatch.setattr('app.password_reset.get_settings', lambda: get_settings().model_copy(update={'mail_host': '127.0.0.1'}))
    assert client.post('/api/auth/forgot-password', json={'email': 'verify@example.com'}, headers=ORIGIN).status_code == 202
    link = next(line for line in reset_mails[0].splitlines() if '/sifre-yenile#' in line)
    reset_token = parse_qs(urlsplit(link).fragment)['token'][0]
    assert verify(client, reset_token).status_code == 400
    assert client.post('/api/auth/verify-email', json={'token': verification_token}).status_code == 403
    assert client.get('/api/auth/verify-email').status_code == 405
    r = verify(client, 'not-a-valid-secret')
    assert r.status_code == 422 and 'not-a-valid-secret' not in r.text
    assert client.post('/api/auth/verify-email', json={'token': verification_token, 'userId': 1}, headers=ORIGIN).status_code == 422


def test_concurrent_verification_succeeds_once(catalog, mailbox):
    client, _, _ = catalog
    create(client)
    value = token(mailbox)
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: verify(client, value).status_code, range(2)))
    assert sorted(results) == [200, 400]


def test_registration_survives_delivery_failure_without_false_verification(catalog, mailbox, monkeypatch):
    client, _, _ = catalog
    def fail(*_):
        raise smtplib.SMTPException('smtp unavailable')
    monkeypatch.setattr('app.email_verification.send_mail', fail)
    r = client.post('/api/auth/register', json={'email': 'verify@example.com', 'username': 'VerifyPlayer', 'password': PASSWORD}, headers=ORIGIN)
    assert r.status_code == 201 and 'set-cookie' not in r.headers
    r = client.post('/api/auth/login', json={'email': 'verify@example.com', 'password': PASSWORD}, headers=ORIGIN)
    assert r.status_code == 200 and not r.json()['user']['isEmailVerified']
