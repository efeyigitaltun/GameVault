from account_helpers import register_and_login
from fastapi.testclient import TestClient
import pytest

ORIGIN = {'Origin': 'http://127.0.0.1:5173'}
PASSWORD = 'A long profile testing passphrase!'


@pytest.fixture
def profile_player(catalog):
    client, _, _ = catalog
    response = register_and_login(client, json={'username': 'ProfilePlayer',
        'email': 'profile@example.com', 'password': PASSWORD}, headers=ORIGIN)
    assert response.status_code == 200
    return client, {**ORIGIN, 'X-CSRF-Token': response.json()['csrfToken']}


def test_profile_persists_normalized_text_across_login_and_supports_clearing_bio(profile_player):
    client, headers = profile_player
    original = client.get('/api/account').json()
    assert original['bio'] == ''
    response = client.put('/api/account/profile', json={'displayName': '  Efe Yiğit ALTUN  ',
        'bio': '  Hikâyeli oyunları severim.\nKeşfetmek güzel!  '}, headers=headers)
    assert response.status_code == 200 and response.headers['Cache-Control'] == 'no-store'
    updated = response.json()
    assert updated['displayName'] == 'Efe Yiğit ALTUN'
    assert updated['bio'] == 'Hikâyeli oyunları severim.\nKeşfetmek güzel!'
    for field in ('id', 'email', 'username', 'isEmailVerified'):
        assert updated[field] == original[field]
    assert client.get('/api/auth/me').json()['user'] == updated
    assert client.post('/api/auth/logout', headers=headers).status_code == 204
    login = client.post('/api/auth/login', json={'email': 'profile@example.com', 'password': PASSWORD}, headers=ORIGIN)
    assert login.status_code == 200 and login.json()['user'] == updated
    headers = {**ORIGIN, 'X-CSRF-Token': login.json()['csrfToken']}
    assert client.get('/api/account').json() == updated
    assert client.put('/api/account/profile', json={'displayName': 'Efe', 'bio': ''}, headers=headers).status_code == 200
    assert client.get('/api/account').json()['bio'] == ''


def test_profile_requires_owner_session_origin_and_csrf(profile_player):
    client, headers = profile_player
    payload = {'displayName': 'Changed', 'bio': 'My bio'}
    assert client.put('/api/account/profile', json=payload, headers=ORIGIN).status_code == 403
    assert client.put('/api/account/profile', json=payload, headers={**headers, 'Origin': 'https://attacker.example'}).status_code == 403
    assert client.put('/api/account/profile', json=payload).status_code == 403
    with TestClient(client.app) as other:
        assert other.put('/api/account/profile', json=payload, headers=headers).status_code == 401
        response = register_and_login(other, json={'username': 'OtherProfile',
            'email': 'other@example.com', 'password': PASSWORD}, headers=ORIGIN)
        other_headers = {**ORIGIN, 'X-CSRF-Token': response.json()['csrfToken']}
        assert other.put('/api/account/profile', json=payload, headers=other_headers).status_code == 200
        assert other.put('/api/account/profile', json={**payload, 'userId': client.get('/api/account').json()['id']}, headers=other_headers).status_code == 422
    assert client.get('/api/account').json()['displayName'] == 'ProfilePlayer'


@pytest.mark.parametrize('changes', [
    {'displayName': ''}, {'displayName': '   '}, {'displayName': 'a' * 81},
    {'displayName': 'First\nSecond'}, {'displayName': 'First\tSecond'}, {'displayName': None},
    {'bio': 'a' * 501}, {'bio': None}, {'role': 'admin'}, {'isPublic': True},
    {'username': 'NewUsername'}, {'email': 'new@example.com'},
])
def test_profile_invalid_or_protected_fields_never_change_saved_data(profile_player, changes):
    client, headers = profile_player
    original = client.get('/api/account').json()
    payload = {'displayName': 'Good name', 'bio': 'A short bio', **changes}
    assert client.put('/api/account/profile', json=payload, headers=headers).status_code == 422
    assert client.get('/api/account').json() == original


def test_profile_boundaries_unicode_and_markup_are_plain_text(profile_player):
    client, headers = profile_player
    payload = {'displayName': 'a' * 80, 'bio': 'b' * 500}
    response = client.put('/api/account/profile', json=payload, headers=headers)
    assert response.status_code == 200 and response.json()['bio'] == payload['bio']
    markup = '<img src=x onerror="alert(1)">\n🎮 Hikâye & keşif'
    response = client.put('/api/account/profile', json={'displayName': 'Çağrı 🎮', 'bio': markup}, headers=headers)
    assert response.status_code == 200 and response.json()['bio'] == markup
    assert client.get('/api/account').json()['displayName'] == 'Çağrı 🎮'
