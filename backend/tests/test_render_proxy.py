from hashlib import sha256

from fastapi import FastAPI, Request
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import select

from app.auth_models import AuthThrottle
from app.render_proxy import RenderClientAddress


def probe_app():
    app = FastAPI()
    app.add_middleware(RenderClientAddress)
    @app.get('/api/health')
    def address(request: Request):
        # Address echo exists only in this test's private ASGI application.
        return {'client': request.client.host, 'scheme': request.url.scheme}
    return app


def test_two_clients_are_distinct_and_forwarded_prefixes_do_not_override_edge():
    with TestClient(probe_app(), client=('10.20.0.4', 1234)) as client:
        first = client.get('/api/health', headers={'CF-Connecting-IP':'8.8.8.8', 'X-Forwarded-For':'1.2.3.4', 'X-Real-IP':'1.2.3.4'})
        second = client.get('/api/health', headers={'CF-Connecting-IP':'1.1.1.1', 'X-Forwarded-For':'8.8.8.8'})
    assert first.json() == {'client':'8.8.8.8', 'scheme':'https'}
    assert second.json()['client'] == '1.1.1.1'
    assert first.headers['x-gamevault-client-source'] == 'render-cloudflare'


def test_public_direct_peer_cannot_claim_an_edge_client():
    with TestClient(probe_app(), client=('9.9.9.9', 1234)) as client:
        response = client.get('/api/health', headers={'CF-Connecting-IP':'8.8.8.8','X-Forwarded-For':'1.1.1.1'})
    assert response.json()['client'] == '9.9.9.9'
    assert response.headers['x-gamevault-client-source'] == 'socket'


@pytest.mark.parametrize('value', ['invalid', '8.8.8.8, 1.1.1.1', '10.1.2.3', '127.0.0.1', '0.0.0.0', '224.0.0.1', 'fe80::1', '8.8.8.8:443'])
def test_invalid_or_private_edge_value_keeps_the_peer(value):
    with TestClient(probe_app(), client=('10.20.0.4', 1234)) as client:
        response = client.get('/api/health', headers={'CF-Connecting-IP':value})
    assert response.json()['client'] == '10.20.0.4'
    assert response.headers['x-gamevault-client-source'] == 'invalid-edge-header'


def test_duplicate_header_or_missing_header_is_not_replaced_by_xff():
    with TestClient(probe_app(), client=('10.20.0.4', 1234)) as client:
        duplicate = client.get('/api/health', headers=[('CF-Connecting-IP','8.8.8.8'),('CF-Connecting-IP','1.1.1.1')])
        missing = client.get('/api/health', headers={'X-Forwarded-For':'8.8.8.8'})
    assert duplicate.json()['client'] == missing.json()['client'] == '10.20.0.4'
    assert missing.headers['x-gamevault-client-source'] == 'missing-edge-header'


@pytest.mark.parametrize('peer,edge,expected', [
    ('::ffff:10.20.0.4', '::ffff:8.8.8.8', '8.8.8.8'),
    ('fd00::4', '2606:4700:4700::1111', '2606:4700:4700::1111'),
])
def test_ipv6_and_mapped_ipv4_are_normalized(peer, edge, expected):
    with TestClient(probe_app(), client=(peer, 1234)) as client:
        response = client.get('/api/health', headers={'CF-Connecting-IP':edge})
    assert response.json()['client'] == expected


def test_real_auth_throttling_separates_clients_and_keeps_account_limit(catalog):
    client, engine, _ = catalog
    # The standard fixture TestClient peer is a literal; use a fresh internal peer
    # against the same isolated app/session override.
    email_a, email_b = 'network-a@example.com', 'network-b@example.com'
    def login(client, ip, email):
        return client.post('/api/auth/login', json={'email':email,'password':'synthetic-wrong-password'},
            headers={'Origin':'http://127.0.0.1:5173', 'CF-Connecting-IP':ip, 'X-Forwarded-For':'4.4.4.4'})
    with TestClient(RenderClientAddress(client.app), client=('10.20.0.4',1234)) as edge:
        for _ in range(10):
            assert login(edge, '8.8.8.8', email_a).status_code == 401
        assert login(edge, '1.1.1.1', email_a).status_code == 429
        assert login(edge, '1.1.1.1', email_b).status_code == 401
    with engine.connect() as connection:
        rows = dict(connection.execute(select(AuthThrottle.key_hash,AuthThrottle.attempts)).all())
    digest = lambda value: sha256(value.encode()).hexdigest()
    assert rows[digest('login-ip:8.8.8.8')] == 10
    assert rows[digest('login-ip:1.1.1.1')] == 2
    assert digest('login-ip:4.4.4.4') not in rows
