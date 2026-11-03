from account_helpers import register_and_login
from io import BytesIO

from alembic import command
from fastapi.testclient import TestClient
from PIL import Image
import pytest
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.auth_models import Profile, User
from app.models import Game

ORIGIN = {'Origin': 'http://127.0.0.1:5173'}


@pytest.fixture
def players(catalog):
    owner, engine, config = catalog
    def register(client, name):
        result = register_and_login(client, json={'username': name, 'email': f'{name.lower()}@example.com',
            'password': 'A long privacy testing passphrase!'}, headers=ORIGIN)
        assert result.status_code == 200
        return {**ORIGIN, 'X-CSRF-Token': result.json()['csrfToken']}
    headers = register(owner, 'PrivatePlayer')
    owner.put('/api/account/profile', json={'displayName': 'Visible gamer', 'bio': 'A public bio'}, headers=headers)
    owner.put('/api/me/library/echoes-of-eden', json={'status': 'completed'}, headers=headers)
    owner.put('/api/me/library/neon-rush', json={'status': 'playing'}, headers=headers)
    owner.put('/api/me/reviews/echoes-of-eden', json={'rating': 5, 'text': 'Published review'}, headers=headers)
    with TestClient(owner.app) as other, TestClient(owner.app) as guest:
        other_headers = register(other, 'OtherPlayer')
        yield owner, headers, other, other_headers, guest, engine, config


def visibility(client, headers, profile, library):
    return client.put('/api/account/privacy', json={'isPublic': profile, 'libraryIsPublic': library}, headers=headers)


def test_defaults_private_and_not_found_are_indistinguishable(players):
    owner, _, other, _, guest, _, _ = players
    state = owner.get('/api/account').json()
    assert not state['isPublic'] and not state['libraryIsPublic']
    for viewer in (owner, other, guest):
        for suffix in ('', '/library', '/avatar'):
            private = viewer.get('/api/players/PrivatePlayer' + suffix)
            missing = viewer.get('/api/players/DoesNotExist' + suffix)
            assert private.status_code == missing.status_code == 404
            assert private.json() == missing.json()
            assert private.headers['Cache-Control'] == 'no-store'
    assert owner.get('/api/me/library').json()['total'] == 2
    assert owner.get('/api/me/character').status_code == 200


def test_public_profile_whitelist_and_hidden_library_do_not_leak_data(players):
    owner, headers, other, _, guest, _, _ = players
    assert visibility(owner, headers, True, False).status_code == 200
    for viewer in (other, guest):
        response = viewer.get('/api/players/privateplayer')
        assert response.status_code == 200 and response.headers['Cache-Control'] == 'no-store'
        data = response.json()
        assert set(data) == {'username', 'displayName', 'bio', 'avatar', 'libraryIsPublic'}
        assert data['displayName'] == 'Visible gamer' and data['bio'] == 'A public bio'
        assert not data['libraryIsPublic']
        hidden = viewer.get('/api/players/PrivatePlayer/library?userId=1')
        assert hidden.status_code == 403 and 'items' not in hidden.json() and 'total' not in hidden.json()
        assert hidden.headers['Cache-Control'] == 'no-store'
    assert 'privateplayer@example.com' not in guest.get('/api/players/PrivatePlayer').text
    assert guest.get('/api/me/character').status_code == 401
    assert guest.get('/api/me/character/ai').status_code == 401
    assert other.get('/api/me/character?userId=1').json()['ratingCount'] == 0


def test_public_library_filters_pagination_and_archived_history(players):
    owner, headers, _, _, guest, engine, _ = players
    visibility(owner, headers, True, True)
    data = guest.get('/api/players/PrivatePlayer/library?sort=name&limit=1').json()
    assert data['total'] == 2 and len(data['items']) == 1
    assert data['items'][0]['game']['slug'] == 'echoes-of-eden'
    assert data['items'][0]['myRating'] == 5 and data['items'][0]['status'] == 'completed'
    assert data['counts']['playing'] == data['counts']['completed'] == 1
    filtered = guest.get('/api/players/PrivatePlayer/library?q=NEON&status=playing').json()
    assert filtered['total'] == 1 and filtered['items'][0]['game']['slug'] == 'neon-rush'
    assert guest.get('/api/players/PrivatePlayer/library?sort=name&offset=1').json()['items'][0]['game']['slug'] == 'neon-rush'
    for query in ('limit=101', 'status=invalid', 'offset=-1'):
        assert guest.get('/api/players/PrivatePlayer/library?' + query).status_code == 422
    with Session(engine) as db, db.begin():
        db.scalar(select(Game).where(Game.slug == 'neon-rush')).is_archived = True
    public = guest.get('/api/players/PrivatePlayer/library').json()
    assert public['total'] == 1 and public['counts']['playing'] == 0
    assert owner.get('/api/me/library').json()['total'] == 2


def test_revoking_visibility_stops_library_and_photo_access_but_preserves_owner_and_reviews(players):
    owner, headers, other, _, guest, _, _ = players
    output = BytesIO(); Image.new('RGB', (64, 64), '#ab3d65').save(output, 'PNG')
    owner.put('/api/account/privacy', json={'isPublic': True, 'libraryIsPublic': True}, headers=headers)
    owner_photo = owner.post('/api/account/avatar/upload', content=output.getvalue(), headers={**headers, 'Content-Type': 'image/png'}).json()['avatar']['url']
    public_photo = guest.get('/api/players/PrivatePlayer').json()['avatar']['url']
    assert public_photo.startswith('/api/players/PrivatePlayer/avatar?v=') and public_photo != owner_photo
    assert guest.get(public_photo).status_code == other.get(public_photo).status_code == 200
    assert guest.get(public_photo).headers['Cache-Control'] == 'no-store'
    assert other.get(owner_photo).status_code == 404
    visibility(owner, headers, True, False)
    assert guest.get('/api/players/PrivatePlayer').status_code == 200
    assert guest.get('/api/players/PrivatePlayer/library').status_code == 403
    assert guest.get(public_photo).status_code == 200
    visibility(owner, headers, False, False)
    for viewer in (other, guest):
        assert viewer.get(public_photo).status_code == 404
        assert viewer.get('/api/players/PrivatePlayer/library').status_code == 404
        assert viewer.get('/api/players/PrivatePlayer').status_code == 404
    assert owner.get(owner_photo).status_code == 200
    assert owner.get('/api/me/library').json()['total'] == 2
    assert guest.get('/api/games/echoes-of-eden').json()['reviews'][0]['text'] == 'Published review'


def test_writes_require_owner_origin_csrf_and_strict_consistent_values(players):
    owner, headers, other, other_headers, guest, _, _ = players
    assert visibility(guest, headers, True, True).status_code == 401
    assert visibility(owner, ORIGIN, True, True).status_code == 403
    assert visibility(owner, {**headers, 'Origin': 'https://attacker.example'}, True, True).status_code == 403
    for payload in ({'isPublic': False, 'libraryIsPublic': True}, {'isPublic': 'true', 'libraryIsPublic': False},
                    {'isPublic': True, 'libraryIsPublic': 1}, {'isPublic': True},
                    {'isPublic': True, 'libraryIsPublic': True, 'userId': 1}):
        assert owner.put('/api/account/privacy', json=payload, headers=headers).status_code == 422
    assert visibility(other, other_headers, True, True).status_code == 200
    assert not owner.get('/api/account').json()['isPublic']
    assert guest.get('/api/players/PrivatePlayer').status_code == 404
    assert guest.get('/api/players/OtherPlayer').status_code == 200
    assert guest.get('/api/players/OtherPlayer/library').json()['total'] == 0


def test_disabled_accounts_are_unavailable_even_if_public(players):
    owner, headers, _, _, guest, engine, _ = players
    visibility(owner, headers, True, True)
    with Session(engine) as db, db.begin():
        db.scalar(select(User).where(User.email == 'privateplayer@example.com')).is_active = False
    assert guest.get('/api/players/PrivatePlayer').status_code == 404
    assert guest.get('/api/players/PrivatePlayer/library').status_code == 404
    assert guest.get('/api/players/PrivatePlayer/avatar').status_code == 404


def test_upgrade_requires_new_explicit_opt_in_without_losing_profile(players):
    owner, headers, _, _, guest, engine, config = players
    owner.put('/api/account/avatar', json={'key': 'mage'}, headers=headers)
    with engine.begin() as connection:
        config.attributes['connection'] = connection
        command.downgrade(config, '0005_avatars')
        connection.execute(text('UPDATE profiles SET is_public = true'))
        command.upgrade(config, 'head')
    account = owner.get('/api/account').json()
    assert account['displayName'] == 'Visible gamer' and account['bio'] == 'A public bio'
    assert account['avatar']['key'] == 'mage'
    assert not account['isPublic'] and not account['libraryIsPublic']
    assert guest.get('/api/players/PrivatePlayer').status_code == 404
