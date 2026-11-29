from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import COOKIE, digest, password_hasher
from app.auth_models import AuthSession, User
from app.config import Settings
import pytest
from pydantic import ValidationError

ORIGIN = {"Origin": "http://127.0.0.1:5173"}
PASSWORD = "A long test passphrase 2026"


def register(client, **changes):
    body = {"email": "player@example.com", "username": "PlayerOne", "password": PASSWORD}
    body.update(changes)
    return client.post("/api/auth/register", json=body, headers=ORIGIN)


def test_registration_hash_success_and_explicit_login_required(catalog):
    client, engine, _ = catalog
    response = register(client)
    assert response.status_code == 201
    assert response.json() == {'message': 'Hesabın oluşturuldu. Devam etmek için giriş yap.'}
    assert response.headers["cache-control"] == "no-store"
    assert PASSWORD not in response.text and "password" not in response.text.lower()
    assert 'set-cookie' not in response.headers and client.cookies.get(COOKIE) is None
    assert client.get('/api/auth/me').json() == {'user': None, 'csrfToken': None}
    assert client.get('/api/account').status_code == 401
    assert client.get('/api/me/library').status_code == 401
    with Session(engine) as db:
        assert db.scalar(select(AuthSession)) is None
    response = client.post('/api/auth/login', json={'email': 'player@example.com', 'password': PASSWORD}, headers=ORIGIN)
    assert response.status_code == 200 and response.json()['user']['username'] == 'PlayerOne'
    cookie = response.headers["set-cookie"]
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie and "Path=/api" in cookie
    assert client.get("/api/auth/me").json()["user"]["email"] == "player@example.com"
    assert client.get("/api/account").status_code == 200
    raw_token = client.cookies.get(COOKIE)
    with Session(engine) as db:
        user = db.scalar(select(User))
        assert user.role == "user" and not user.is_email_verified
        assert user.password_hash.startswith("$argon2id$")
        assert password_hasher.verify(PASSWORD, user.password_hash)
        assert db.get(AuthSession, digest(raw_token)) is not None
        assert db.get(AuthSession, raw_token) is None


def test_duplicate_case_insensitive_identifiers_and_validation(catalog):
    client, _, _ = catalog
    assert register(client).status_code == 201
    assert register(client, email="PLAYER@EXAMPLE.COM", username="AnotherName").status_code == 409
    assert register(client, email="another@example.com", username="playerone").status_code == 409
    short = "short-password"
    response = register(client, email="new@example.com", username="NewPlayer", password=short)
    assert response.status_code == 422 and short not in response.text
    assert register(client, email="bad", username="NewPlayer").status_code == 422
    assert register(client, email="new@example.com", username="../invalid").status_code == 422
    assert register(client, email="new@example.com", username="NewPlayer", role="admin").status_code == 422


def test_login_generic_error_rotation_logout_and_replay(catalog):
    client, _, _ = catalog
    assert register(client).status_code == 201
    result = client.post('/api/auth/login', json={'email': 'player@example.com', 'password': PASSWORD}, headers=ORIGIN).json()
    old_token = client.cookies.get(COOKIE)
    wrong = client.post("/api/auth/login", json={"email": "player@example.com", "password": "not correct"}, headers=ORIGIN)
    missing = client.post("/api/auth/login", json={"email": "missing@example.com", "password": "not correct"}, headers=ORIGIN)
    assert wrong.status_code == missing.status_code == 401
    assert wrong.json() == missing.json()
    response = client.post("/api/auth/login", json={"email": " PLAYER@EXAMPLE.COM ", "password": PASSWORD}, headers=ORIGIN)
    assert response.status_code == 200
    assert client.cookies.get(COOKIE) != old_token
    assert client.get("/api/auth/me", headers={"Cookie": f"{COOKIE}={old_token}"}).json()["user"] is None
    token = response.cookies.get(COOKIE)
    csrf = response.json()["csrfToken"]
    assert client.post("/api/auth/logout", headers=ORIGIN).status_code == 403
    assert client.post("/api/auth/logout", headers={**ORIGIN, "X-CSRF-Token": result["csrfToken"]}).status_code == 403
    assert client.post("/api/auth/logout", headers={**ORIGIN, "X-CSRF-Token": csrf}).status_code == 204
    assert client.get("/api/account", headers={"Cookie": f"{COOKIE}={token}"}).status_code == 401


def test_expired_and_disabled_sessions_are_rejected(catalog):
    client, engine, _ = catalog
    register(client)
    client.post('/api/auth/login', json={'email': 'player@example.com', 'password': PASSWORD}, headers=ORIGIN)
    with Session(engine) as db, db.begin():
        session = db.scalar(select(AuthSession))
        session.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    assert client.get("/api/account").status_code == 401
    assert client.get("/api/auth/me").json()["user"] is None
    client.post("/api/auth/login", json={"email": "player@example.com", "password": PASSWORD}, headers=ORIGIN)
    with Session(engine) as db, db.begin():
        db.scalar(select(User)).is_active = False
    assert client.get("/api/account").status_code == 401


def test_mutations_reject_cross_site_or_missing_origin(catalog):
    client, _, _ = catalog
    body = {"email": "player@example.com", "username": "PlayerOne", "password": PASSWORD}
    assert client.post("/api/auth/register", json=body).status_code == 403
    assert client.post("/api/auth/register", json=body, headers={"Origin": "https://attacker.example"}).status_code == 403
    assert client.get("/api/account").status_code == 401


def test_login_throttling_is_persistent(catalog):
    client, _, _ = catalog
    for _ in range(10):
        response = client.post("/api/auth/login", json={"email": "missing@example.com", "password": "wrong"}, headers=ORIGIN)
        assert response.status_code == 401
    response = client.post("/api/auth/login", json={"email": "missing@example.com", "password": "wrong"}, headers=ORIGIN)
    assert response.status_code == 429
    assert int(response.headers["retry-after"]) > 0


def test_production_requires_https_and_sets_secure_cookie(catalog, monkeypatch):
    client, _, _ = catalog
    with pytest.raises(ValidationError):
        Settings(postgres_password="test-only", app_env="production", auth_cookie_secure=False)
    settings = Settings(postgres_password="test-only", app_env="production", auth_cookie_secure=True,
                        auth_allowed_origins="https://app.example", public_app_url='https://app.example', mail_host='')
    monkeypatch.setattr("app.auth.get_settings", lambda: settings)
    response = client.post("/api/auth/register", json={"email": "secure@example.com", "username": "SecurePlayer", "password": PASSWORD}, headers={"Origin": "https://app.example"})
    assert response.status_code == 201
    assert 'set-cookie' not in response.headers
    response = client.post('/api/auth/login', json={'email': 'secure@example.com', 'password': PASSWORD}, headers={'Origin': 'https://app.example'})
    assert response.status_code == 200
    assert "Secure" in response.headers["set-cookie"]
