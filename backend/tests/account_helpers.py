"""Test setup follows the product flow: create an account, then log in explicitly."""
def register_and_login(client, *, json, headers):
    registration = client.post('/api/auth/register', json=json, headers=headers)
    assert registration.status_code == 201
    assert 'set-cookie' not in registration.headers
    login = client.post('/api/auth/login', json={key: json[key] for key in ('email', 'password')}, headers=headers)
    assert login.status_code == 200
    return login
