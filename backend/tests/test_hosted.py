import json

from fastapi.testclient import TestClient
import httpx
from pydantic import ValidationError
import pytest

from app.config import Settings
from app.hosted_web import create_hosted_app
from app.mailer import send_mail
from app.hosted_start import trusted_proxies


def configured(**values):
    return Settings(_env_file=None, **{'postgres_password': 'synthetic-db-password', **values})


def test_external_postgresql_url_keeps_password_and_tls_options():
    settings = configured(DATABASE_URL='postgresql://user:pa%40ss@db.example:5432/gamevault?sslmode=verify-full&channel_binding=require')
    url = settings.database_url
    assert url.drivername == 'postgresql+psycopg' and url.password == 'pa@ss'
    assert url.query == {'sslmode': 'verify-full', 'channel_binding': 'require'}
    assert 'pa@ss' not in str(url) and 'pa%40ss' not in str(settings)
    # model_dump round trip is used by the local SMTP setup helper.
    assert Settings(_env_file=None, **settings.model_dump()).database_url == url


@pytest.mark.parametrize('value', ['not-a-url-private-key', 'sqlite:///private-key', 'postgresql://u:private-key@host/db?sslmode=disable'])
def test_invalid_or_unencrypted_production_database_is_rejected_without_secret(value):
    with pytest.raises(ValidationError) as error:
        configured(DATABASE_URL=value, app_env='production', auth_cookie_secure=True,
                   public_app_url='https://app.example', auth_allowed_origins='https://app.example')
    assert 'private-key' not in str(error.value)


def test_database_url_alone_can_configure_hosted_database():
    settings = configured(postgres_password='', DATABASE_URL='postgresql://u:p@host/db?sslmode=require')
    assert settings.database_url.host == 'host'
    with pytest.raises(ValidationError):
        configured(postgres_password='', DATABASE_URL='')


def test_ui_fallback_headers_and_missing_api_or_files(tmp_path):
    (tmp_path / 'index.html').write_text('<html>GameVault probe</html>')
    (tmp_path / 'assets').mkdir()
    (tmp_path / 'assets/test.js').write_text('console.log("probe")')
    (tmp_path / '.env').write_text('never serve this')
    with TestClient(create_hosted_app(tmp_path)) as client:
        for path in ('/', '/giris', '/profil', '/oyuncu/player.name'):
            response = client.get(path)
            assert response.status_code == 200 and 'GameVault probe' in response.text, path
            assert response.headers['cache-control'] == 'no-cache'
            assert response.headers['x-content-type-options'] == 'nosniff'
            assert "frame-ancestors 'none'" in response.headers['content-security-policy']
        response = client.get('/assets/test.js')
        assert response.status_code == 200 and 'javascript' in response.headers['content-type']
        for path in ('/api', '/api/does-not-exist'):
            response = client.get(path)
            assert response.status_code == 404 and response.headers['content-type'] == 'application/json'
            assert response.headers['cache-control'] == 'no-store'
        for path in ('/.env', '/assets/missing.js', '/missing.png', '/%2e%2e/.env'):
            assert client.get(path).status_code == 404
        assert client.post('/profil').status_code == 405


def test_resend_https_payload_and_recipient_guard(monkeypatch):
    settings = configured(mail_transport='resend', resend_api_key='re_synthetic-only', mail_test_recipient='owner@example.com')
    assert settings.mail_enabled and not settings.mail_host
    monkeypatch.setattr('app.mailer.get_settings', lambda: settings)
    requests = []
    original_client = httpx.Client
    def handle(request):
        requests.append(request)
        assert str(request.url) == 'https://api.resend.com/emails'
        assert request.headers['authorization'] == 'Bearer re_synthetic-only'
        assert json.loads(request.content) == {'from': 'GameVault <noreply@gamevault.example.com>',
            'to': ['owner@example.com'], 'subject': 'Şifre yenileme', 'text': 'Özel bağlantı'}
        return httpx.Response(200, json={'id': 'synthetic-message-id'})
    monkeypatch.setattr('app.mailer.httpx.Client', lambda **kwargs: original_client(transport=httpx.MockTransport(handle), **kwargs))
    send_mail('owner@example.com', 'Şifre yenileme', 'Özel bağlantı')
    with pytest.raises(ValueError):
        send_mail('other@example.com', 'Blocked', 'No delivery')
    assert len(requests) == 1


@pytest.mark.parametrize('failure', ['provider', 'timeout', 'redirect', 'malformed', 'missing-id'])
def test_resend_failures_are_sanitized_and_not_retried(monkeypatch, failure):
    settings = configured(mail_transport='resend', resend_api_key='re_private-key')
    monkeypatch.setattr('app.mailer.get_settings', lambda: settings)
    original_client = httpx.Client
    calls = []
    def handle(request):
        calls.append(request)
        if failure == 'timeout':
            raise httpx.ReadTimeout('private-provider-body', request=request)
        if failure == 'redirect':
            return httpx.Response(302, headers={'Location': 'https://other.example/private-key'})
        if failure == 'malformed':
            return httpx.Response(200, text='private-provider-body')
        if failure == 'missing-id':
            return httpx.Response(200, json=[])
        return httpx.Response(403, json={'message': 'private-provider-body'})
    monkeypatch.setattr('app.mailer.httpx.Client', lambda **kwargs: original_client(transport=httpx.MockTransport(handle), **kwargs))
    with pytest.raises(ValueError) as error:
        send_mail('owner@example.com', 'Test', 'private-reset-link')
    assert len(calls) == 1
    assert all(value not in str(error.value) for value in ('private-key', 'private-provider-body', 'private-reset-link'))


def test_resend_transport_requires_key():
    with pytest.raises(ValidationError):
        configured(mail_transport='resend', resend_api_key='')


def test_only_explicit_proxy_networks_are_accepted():
    assert trusted_proxies('') == ''
    assert trusted_proxies('127.0.0.1, 10.20.0.0/16') == '127.0.0.1,10.20.0.0/16'
    for value in ('*', '0.0.0.0/0', '::/0', 'not-a-network'):
        with pytest.raises(ValueError):
            trusted_proxies(value)
