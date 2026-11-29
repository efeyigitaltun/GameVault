from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from base64 import urlsafe_b64encode
import json
from types import SimpleNamespace
from urllib.parse import parse_qs, urlsplit

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from google.auth import crypt, jwt
from google.auth.exceptions import GoogleAuthError
import httpx
from pydantic import SecretStr
import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import COOKIE, digest
from app.auth_models import AuthSession, GoogleIdentity, GoogleLoginState, User
from app.config import get_settings
from app.google_login import CALLBACK, FLOW_COOKIE, exchange_code, safe_next
from account_helpers import register_and_login

ORIGIN = {'Origin': 'http://127.0.0.1:5173'}
PASSWORD = 'Google account link test passphrase!'


@pytest.fixture
def google(monkeypatch):
    settings = get_settings().model_copy(update={
        'google_client_id': 'test-client.apps.googleusercontent.com',
        'google_client_secret': SecretStr('test-client-secret'),
        'public_app_url': ORIGIN['Origin']})
    monkeypatch.setattr('app.google_login.get_settings', lambda: settings)
    monkeypatch.setattr('app.auth.get_settings', lambda: settings)
    data = {'claims': {}, 'calls': []}

    def exchange(code, verifier):
        data['calls'].append((code, verifier))
        return data['claims']

    monkeypatch.setattr('app.google_login.exchange_code', exchange)
    return data


def begin(client, *, link=False, next_path='/profil', headers=None):
    response = client.post('/api/auth/google/start', json={'nextPath': next_path, 'link': link}, headers=headers or ORIGIN)
    assert response.status_code == 200
    params = {key: values[0] for key, values in parse_qs(urlsplit(response.json()['url']).query).items()}
    return SimpleNamespace(response=response, **params)


def complete(client, flow, google, **claims):
    google['claims'] = {'sub': 'google-subject-1', 'email': 'google-player@example.com', 'email_verified': True, 'nonce': flow.nonce, **claims}
    return client.get(CALLBACK, params={'state': flow.state, 'code': 'test-authorization-code'}, follow_redirects=False)


def local(client):
    return register_and_login(client, json={'email': 'local@example.com', 'username': 'LocalPlayer', 'password': PASSWORD}, headers=ORIGIN).json()


def test_disabled_is_explicit_and_does_not_start_flow(catalog, monkeypatch):
    client, engine, _ = catalog
    settings = get_settings().model_copy(update={'google_client_id': '', 'google_client_secret': SecretStr('')})
    monkeypatch.setattr('app.google_login.get_settings', lambda: settings)
    r = client.get('/api/auth/google')
    assert r.json() == {'enabled': False, 'linked': False} and r.headers['cache-control'] == 'no-store'
    assert client.post('/api/auth/google/start', json={}, headers=ORIGIN).status_code == 503
    assert 'google=unavailable' in client.get(CALLBACK, follow_redirects=False).headers['location']
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(GoogleLoginState)) == 0


def test_start_binds_browser_nonce_pkce_and_fixed_callback(catalog, google):
    client, engine, _ = catalog
    flow = begin(client, next_path='https://evil.example/path')
    assert flow.response.headers['cache-control'] == 'no-store'
    assert flow.response.json()['url'].startswith('https://accounts.google.com/o/oauth2/v2/auth?')
    assert flow.redirect_uri == ORIGIN['Origin'] + CALLBACK and flow.scope == 'openid email'
    assert flow.response_type == 'code' and flow.code_challenge_method == 'S256'
    assert 'client_secret' not in flow.response.text and 'access_type' not in flow.response.text
    cookie = flow.response.headers['set-cookie']
    assert 'HttpOnly' in cookie and 'SameSite=lax' in cookie and 'Path=/api/auth/google' in cookie
    browser = client.cookies.get(FLOW_COOKIE)
    with Session(engine) as db:
        saved = db.get(GoogleLoginState, digest(flow.state))
        assert saved.browser_hash == digest(browser) and saved.nonce_hash == digest(flow.nonce)
        assert saved.next_path == '/' and saved.link_user_id is None and saved.session_hash is None
        assert saved.code_verifier not in flow.response.text
        assert flow.code_challenge == urlsafe_b64encode(sha256(saved.code_verifier.encode()).digest()).rstrip(b'=').decode()
        assert timedelta(minutes=9) < saved.expires_at - datetime.now(timezone.utc) <= timedelta(minutes=10)
    again = begin(client)
    with Session(engine) as db:
        assert db.get(GoogleLoginState, digest(flow.state)) is None
        assert db.get(GoogleLoginState, digest(again.state)) is not None


def test_start_requires_origin_and_current_session_csrf_for_link(catalog, google):
    client, _, _ = catalog
    assert client.get('/api/auth/google/start').status_code == 405
    assert client.post('/api/auth/google/start', json={}).status_code == 403
    assert client.post('/api/auth/google/start', json={}, headers={'Origin': 'http://localhost:5173'}).status_code == 409
    assert client.post('/api/auth/google/start', json={'link': True}, headers=ORIGIN).status_code == 401
    logged = local(client)
    assert client.post('/api/auth/google/start', json={}, headers=ORIGIN).status_code == 409
    assert client.post('/api/auth/google/start', json={'link': True}, headers=ORIGIN).status_code == 403
    begin(client, link=True, headers={**ORIGIN, 'X-CSRF-Token': logged['csrfToken']})


def test_new_account_returning_subject_and_replay(catalog, google):
    client, engine, _ = catalog
    first = begin(client)
    response = complete(client, first, google)
    assert response.status_code == 303 and response.headers['location'] == ORIGIN['Origin'] + '/profil'
    assert response.headers['cache-control'] == 'no-store' and response.headers['referrer-policy'] == 'no-referrer'
    account = client.get('/api/account').json()
    assert account['email'] == 'google-player@example.com' and account['isEmailVerified'] and account['role'] == 'user'
    assert not account['isPublic'] and not account['libraryIsPublic'] and account['avatar'] is None
    assert account['username'].startswith('Oyuncu_') and client.cookies.get(FLOW_COOKIE) is None
    cookie = client.cookies.get(COOKIE)
    assert 'HttpOnly' in response.headers['set-cookie']
    assert 'google=expired' in client.get(CALLBACK, params={'state': first.state, 'code': 'again'}, follow_redirects=False).headers['location']
    assert client.cookies.get(COOKIE) == cookie
    client.cookies.clear()
    second = begin(client)
    # Identity follows Google's stable subject; a changed provider email must not overwrite profile data.
    complete(client, second, google, email='changed@example.com')
    assert client.get('/api/account').json() == account
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(User)) == 1
        assert db.scalar(select(func.count()).select_from(GoogleIdentity)) == 1
        assert db.scalar(select(User)).password_hash is None


@pytest.mark.parametrize('case', ['no_cookie', 'wrong_browser', 'wrong_state', 'expired', 'duplicate_state'])
def test_flow_rejects_unbound_expired_or_ambiguous_callback(catalog, google, case):
    client, engine, _ = catalog
    flow = begin(client)
    params = {'state': flow.state, 'code': 'authorization-code'}
    if case == 'no_cookie':
        client.cookies.clear()
    elif case == 'wrong_browser':
        client.cookies.set(FLOW_COOKIE, 'x' * 43, domain='testserver.local', path='/api/auth/google')
    elif case == 'wrong_state':
        params['state'] = 'x' * 43
    elif case == 'expired':
        with Session(engine) as db, db.begin():
            db.get(GoogleLoginState, digest(flow.state)).expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    else:
        params['state'] = [flow.state, flow.state]
    response = client.get(CALLBACK, params=params, follow_redirects=False)
    assert 'google=expired' in response.headers['location'] and not google['calls']
    assert client.get('/api/auth/me').json()['user'] is None


@pytest.mark.parametrize('claims', [{'nonce': 'wrong'}, {'email_verified': False}, {'email_verified': 'true'}, {'email': 'bad'}, {'sub': ''}, {'sub': '\u0000'}])
def test_claims_cannot_create_account(catalog, google, claims):
    client, engine, _ = catalog
    response = complete(client, begin(client), google, **claims)
    assert 'google=failed' in response.headers['location']
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(User)) == 0
        assert db.scalar(select(func.count()).select_from(GoogleLoginState)) == 0


def test_cancel_and_provider_failure_are_safe_and_consume_flow(catalog, google, monkeypatch):
    client, _, _ = catalog
    flow = begin(client)
    response = client.get(CALLBACK, params={'state': flow.state, 'error': 'access_denied', 'error_description': 'unsafe-provider-text'}, follow_redirects=False)
    assert 'google=cancelled' in response.headers['location'] and 'unsafe' not in response.headers['location']
    assert not google['calls']
    flow = begin(client)
    def unavailable(*_):
        raise httpx.ConnectTimeout('private provider details')
    monkeypatch.setattr('app.google_login.exchange_code', unavailable)
    response = complete(client, flow, google)
    assert 'google=failed' in response.headers['location'] and 'private' not in response.text
    assert client.get('/api/auth/me').json()['user'] is None


def test_existing_email_requires_explicit_authenticated_link(catalog, google):
    client, engine, _ = catalog
    logged = local(client)
    before = logged['user']
    client.cookies.clear()
    response = complete(client, begin(client), google, email=before['email'])
    assert 'google=existing_account' in response.headers['location']
    assert client.get('/api/auth/me').json()['user'] is None
    logged = client.post('/api/auth/login', json={'email': before['email'], 'password': PASSWORD}, headers=ORIGIN).json()
    old_cookie = client.cookies.get(COOKIE)
    flow = begin(client, link=True, headers={**ORIGIN, 'X-CSRF-Token': logged['csrfToken']})
    response = complete(client, flow, google, email=before['email'])
    assert response.headers['location'] == ORIGIN['Origin'] + '/profil?google=linked'
    assert client.cookies.get(COOKIE) == old_cookie
    after = client.get('/api/account').json()
    assert after == {**before, 'isEmailVerified': True}
    assert client.get('/api/auth/google').json() == {'enabled': True, 'linked': True}
    client.cookies.clear()
    complete(client, begin(client), google, email=before['email'])
    assert client.get('/api/account').json() == after
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(User)) == 1
        assert db.scalar(select(User)).password_hash is not None


@pytest.mark.parametrize('case', ['email_mismatch', 'logout', 'revoked', 'inactive'])
def test_link_cannot_use_different_email_or_lost_session(catalog, google, case):
    client, engine, _ = catalog
    logged = local(client)
    flow = begin(client, link=True, headers={**ORIGIN, 'X-CSRF-Token': logged['csrfToken']})
    if case == 'logout':
        client.cookies.delete(COOKIE, domain='testserver.local', path='/api')
    elif case in ('revoked', 'inactive'):
        with Session(engine) as db, db.begin():
            if case == 'revoked':
                db.delete(db.scalar(select(AuthSession)))
            else:
                db.scalar(select(User)).is_active = False
    response = complete(client, flow, google, email='other@example.com' if case == 'email_mismatch' else 'local@example.com')
    assert 'google=link_email' in response.headers['location'] if case == 'email_mismatch' else 'google=link_session' in response.headers['location']
    with Session(engine) as db:
        assert not db.scalar(select(User)).is_email_verified
        assert db.scalar(select(func.count()).select_from(GoogleIdentity)) == 0


def test_flow_cannot_switch_session_created_in_another_tab(catalog, google):
    client, _, _ = catalog
    flow = begin(client)
    logged = local(client)
    cookie = client.cookies.get(COOKIE)
    complete(client, flow, google)
    assert client.get('/api/auth/me').json()['user'] == logged['user']
    assert client.cookies.get(COOKIE) == cookie


def test_link_cannot_take_another_accounts_google_identity(catalog, google):
    client, engine, _ = catalog
    complete(client, begin(client), google)
    owner_id = client.get('/api/account').json()['id']
    client.cookies.clear()
    logged = local(client)
    flow = begin(client, link=True, headers={**ORIGIN, 'X-CSRF-Token': logged['csrfToken']})
    response = complete(client, flow, google, email='local@example.com')
    assert 'google=conflict' in response.headers['location']
    assert client.get('/api/account').json() == logged['user']
    with Session(engine) as db:
        assert db.get(GoogleIdentity, 'google-subject-1').user_id == owner_id


def test_disabled_google_account_stays_disabled(catalog, google):
    client, engine, _ = catalog
    complete(client, begin(client), google)
    client.cookies.clear()
    with Session(engine) as db, db.begin():
        db.scalar(select(User)).is_active = False
    response = complete(client, begin(client), google)
    assert 'google=failed' in response.headers['location']
    assert client.get('/api/auth/me').json()['user'] is None


def test_start_and_callback_have_bounded_attempts(catalog, google):
    client, _, _ = catalog
    for _ in range(20):
        assert client.post('/api/auth/google/start', json={}, headers=ORIGIN).status_code == 200
    limited = client.post('/api/auth/google/start', json={}, headers=ORIGIN)
    assert limited.status_code == 429 and int(limited.headers['retry-after']) > 0
    for _ in range(50):
        assert client.get(CALLBACK, follow_redirects=False).status_code == 303
    assert client.get(CALLBACK, follow_redirects=False).status_code == 429


def test_one_callback_wins_concurrent_replay(catalog, google):
    client, engine, _ = catalog
    flow = begin(client)
    browser = client.cookies.get(FLOW_COOKIE)
    google['claims'] = {'sub': 'concurrent-google', 'email': 'concurrent@example.com', 'email_verified': True, 'nonce': flow.nonce}
    def attempt(_):
        with TestClient(client.app) as tab:
            tab.cookies.set(FLOW_COOKIE, browser, path='/api/auth/google')
            return tab.get(CALLBACK, params={'state': flow.state, 'code': 'code'}, follow_redirects=False).headers['location']
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(attempt, range(2)))
    assert sorted('google=expired' in value for value in results) == [False, True]
    assert len(google['calls']) == 1
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(User)) == 1


@pytest.fixture(scope='module')
def signing_keys():
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    private = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    public = key.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    return crypt.RSASigner.from_string(private, key_id='test-key'), public.decode()


@pytest.mark.parametrize('case', ['valid', 'signature', 'audience', 'presenter', 'issuer', 'expired', 'missing_token'])
def test_exchange_uses_official_signature_and_claim_verifier(google, monkeypatch, signing_keys, case):
    signer, public = signing_keys
    now = int(datetime.now(timezone.utc).timestamp())
    claims = {'iss': 'https://accounts.google.com', 'aud': 'test-client.apps.googleusercontent.com',
              'sub': 'signed-user', 'iat': now - 10, 'exp': now + 600, 'email': 'signed@example.com', 'email_verified': True, 'nonce': 'test-nonce'}
    if case == 'audience':
        claims['aud'] = 'other-client.apps.googleusercontent.com'
    elif case == 'presenter':
        claims['azp'] = 'other-client.apps.googleusercontent.com'
    elif case == 'issuer':
        claims['iss'] = 'https://evil.example'
    elif case == 'expired':
        claims['exp'] = now - 1
    signed = jwt.encode(signer, claims).decode()
    if case == 'signature':
        pieces = signed.split('.')
        pieces[2] = ('A' if pieces[2][0] != 'A' else 'B') + pieces[2][1:]
        signed = '.'.join(pieces)
    class TokenClient:
        def __init__(self, **kwargs):
            assert kwargs == {'timeout': 10, 'follow_redirects': False}
        def __enter__(self):
            return self
        def __exit__(self, *_):
            pass
        def post(self, url, *, data):
            assert url == 'https://oauth2.googleapis.com/token'
            assert data['client_secret'] == 'test-client-secret' and data['code_verifier'] == 'test-verifier'
            assert data['redirect_uri'] == ORIGIN['Origin'] + CALLBACK
            return httpx.Response(200, json={} if case == 'missing_token' else {'id_token': signed}, request=httpx.Request('POST', url))
    def certificates(*_, **kwargs):
        assert kwargs['timeout'] == 10
        return SimpleNamespace(status=200, data=json.dumps({'test-key': public}).encode())
    monkeypatch.setattr('app.google_login.httpx.Client', TokenClient)
    monkeypatch.setattr('app.google_login.GoogleRequest', lambda **_: certificates)
    if case == 'valid':
        assert exchange_code('test-code', 'test-verifier') == claims
    else:
        with pytest.raises((ValueError, GoogleAuthError)):
            exchange_code('test-code', 'test-verifier')


def test_safe_next_rejects_external_and_unsupported_targets():
    assert safe_next('/oyun/echoes-of-eden') == '/oyun/echoes-of-eden'
    for value in ('//evil.example', 'https://evil.example', '/profil?redirect=bad', '/profil#bad', '/api/auth/logout', '/\\evil'):
        assert safe_next(value) == '/'
