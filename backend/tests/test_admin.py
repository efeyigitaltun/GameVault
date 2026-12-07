import pytest
from account_helpers import register_and_login
from app.admin_account import change_role
from app.auth_models import User
from app.models import Game
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

ORIGIN = {'Origin': 'http://127.0.0.1:5173'}


def payload(**updates):
    return {'slug': 'new-adventure', 'title': 'Yeni Macera', 'theme': 'Keşif',
            'description': 'Yeni dünyalar keşfet.', 'about': 'Bir keşif yolculuğu.',
            'genres': ['Bulmaca'], 'platforms': ['PC'], 'tags': ['Keşif'],
            'languages': ['Türkçe'], 'mode': 'Tek oyunculu', 'cover': 'vault',
            'popularity': 0, 'isFeatured': False, 'supportsCompletion': True, 'featureText': None, **updates}


@pytest.fixture
def managers(catalog):
    client, engine, _ = catalog
    result = register_and_login(client, json={'username': 'AdminPlayer',
        'email': 'admin@example.com', 'password': 'A long admin testing passphrase!'}, headers=ORIGIN)
    assert result.status_code == 200 and result.json()['user']['role'] == 'user'
    headers = {**ORIGIN, 'X-CSRF-Token': result.json()['csrfToken']}
    with Session(engine) as db:
        change_role(db, 'AdminPlayer', 'admin', apply=True)
    with TestClient(client.app) as player, TestClient(client.app) as guest:
        result = register_and_login(player, json={'username': 'OrdinaryPlayer',
            'email': 'ordinary@example.com', 'password': 'A long player testing passphrase!'}, headers=ORIGIN)
        assert result.status_code == 200
        player_headers = {**ORIGIN, 'X-CSRF-Token': result.json()['csrfToken']}
        yield client, headers, player, player_headers, guest, engine


def test_guest_and_ordinary_user_cannot_manage_catalog_or_forge_role(managers):
    admin, _, player, headers, guest, _ = managers
    assert admin.get('/api/auth/me').json()['user']['role'] == 'admin'
    for client, expected in ((guest, 401), (player, 403)):
        forged = {**headers, 'X-Role': 'admin'}
        assert client.get('/api/admin/games', headers=forged).status_code == expected
        assert client.post('/api/admin/games', json=payload(), headers=forged).status_code == expected
        assert client.put('/api/admin/games/echoes-of-eden', json=payload(slug='echoes-of-eden'), headers=forged).status_code == expected
        assert client.put('/api/admin/games/echoes-of-eden/archive', json={'isArchived': True}, headers=forged).status_code == expected
    assert player.put('/api/account/profile', json={'displayName': 'Admin', 'bio': '', 'role': 'admin'}, headers=headers).status_code == 422
    assert guest.post('/api/auth/register', json={'username': 'FakeAdmin', 'email': 'fake@example.com',
        'password': 'A long testing passphrase!', 'role': 'admin'}, headers=ORIGIN).status_code == 422
    assert player.get('/api/auth/me').json()['user']['role'] == 'user'


def test_admin_writes_require_origin_and_csrf(managers):
    admin, headers, _, _, _, _ = managers
    operations = [('post', '/api/admin/games', payload()),
                  ('put', '/api/admin/games/echoes-of-eden', payload(slug='echoes-of-eden')),
                  ('put', '/api/admin/games/echoes-of-eden/archive', {'isArchived': True})]
    for method, url, body in operations:
        for bad_headers in (ORIGIN, {**headers, 'Origin': 'https://other.example'}, {**headers, 'X-CSRF-Token': 'wrong'}):
            assert getattr(admin, method)(url, json=body, headers=bad_headers).status_code == 403
    assert admin.get('/api/admin/games').json()['total'] == 4


def test_create_edit_search_and_reference_metadata_reach_public_catalog(managers):
    admin, headers, _, _, guest, engine = managers
    result = admin.post('/api/admin/games', json=payload(platforms=['PC', ' PC ', 'pc']), headers=headers)
    assert result.status_code == 201
    assert result.json()['genres'] == ['Bulmaca'] and result.json()['platforms'] == ['PC'] and not result.json()['isDemo']
    assert result.headers['Cache-Control'] == 'no-store'
    public = guest.get('/api/games/new-adventure').json()
    assert public['ratingCount'] == 0 and public['rating'] == 0 and not public['isDemoRating']
    assert public['previewReviews'] == [] and public['artwork']['card'] == '/assets/vault-card.svg'
    assert guest.get('/api/games', params={'genre': 'Bulmaca'}).json()['total'] == 1
    assert 'Bulmaca' in guest.get('/api/catalog/options').json()['genres']
    updated = payload(title='İz Sürücü', genres=['Strateji'], platforms=['Mobil'], tags=['Planlama'], languages=['İngilizce'], cover='neon')
    assert admin.put('/api/admin/games/new-adventure', json=updated, headers=headers).status_code == 200
    assert guest.get('/api/games?q=İZ SÜRÜCÜ').json()['total'] == 1
    public = guest.get('/api/games/new-adventure').json()
    assert public['genre'] == 'Strateji' and public['platforms'] == ['Mobil'] and public['tags'] == ['Planlama']
    assert public['artwork']['cardMobile'] == '/assets/neon-mobile-card.svg'
    listing = admin.get('/api/admin/games?q=iz&status=active&limit=1').json()
    assert listing['total'] == 1 and listing['items'][0]['title'] == 'İz Sürücü'
    assert admin.get('/api/admin/games?offset=4&limit=1').json()['total'] == 5
    assert admin.post('/api/admin/games', json=payload(), headers=headers).status_code == 409
    with Session(engine) as db:
        assert db.scalar(select(Game).where(Game.slug == 'new-adventure')).search_title == 'iz surucu'


def test_featured_handoff_archive_restore_and_player_history(managers):
    admin, headers, player, personal, guest, _ = managers
    assert player.put('/api/me/library/neon-rush', json={'status': 'playing'}, headers=personal).status_code == 200
    assert player.put('/api/me/reviews/neon-rush', json={'rating': 5, 'text': 'Saved review'}, headers=personal).status_code == 200
    neon = next(item for item in admin.get('/api/admin/games').json()['items'] if item['slug'] == 'neon-rush')
    editable = {key: value for key, value in neon.items() if key not in ('isDemo', 'isArchived', 'coverUrl', 'backdropUrl')}
    editable['isFeatured'] = True
    assert admin.put('/api/admin/games/neon-rush', json=editable, headers=headers).status_code == 200
    assert guest.get('/api/games/featured').json()['slug'] == 'neon-rush'
    assert len([item for item in admin.get('/api/admin/games').json()['items'] if item['isFeatured']]) == 1
    archived = admin.put('/api/admin/games/neon-rush/archive', json={'isArchived': True}, headers=headers)
    assert archived.status_code == 200 and not archived.json()['isFeatured']
    assert guest.get('/api/games/featured').json() is None
    assert guest.get('/api/games/neon-rush').status_code == 404
    assert guest.get('/api/games').json()['total'] == 3
    detail = player.get('/api/games/neon-rush').json()
    assert detail['isArchived'] and detail['ratingCount'] == 1 and detail['reviews'][0]['text'] == 'Saved review'
    assert player.get('/api/me/library').json()['items'][0]['game']['isArchived']
    assert player.put('/api/me/reviews/neon-rush', json={'rating': 2, 'text': 'Change'}, headers=personal).status_code == 409
    assert admin.put('/api/admin/games/neon-rush', json=editable, headers=headers).status_code == 409
    assert admin.get('/api/admin/games?status=archived').json()['total'] == 1
    restored = admin.put('/api/admin/games/neon-rush/archive', json={'isArchived': False}, headers=headers)
    assert restored.status_code == 200 and not restored.json()['isFeatured']
    assert guest.get('/api/games/neon-rush').json()['ratingCount'] == 1
    assert guest.get('/api/games').json()['total'] == 4


def test_invalid_payload_and_immutable_slug_leave_catalog_unchanged(managers):
    admin, headers, _, _, _, _ = managers
    for body in (payload(slug='../escape'), payload(cover='https://evil.example/image.svg'),
                 payload(genres=[]), payload(genres=['Macera', 'RPG']), payload(tags=['a' * 65]), payload(platforms=[' ']),
                 payload(isFeatured='true'), payload(popularity=-1), payload(popularity=True),
                 payload(title='line\nbreak'), payload(title='ﬄ' * 100), payload(rating=5), payload(isArchived=True)):
        assert admin.post('/api/admin/games', json=body, headers=headers).status_code == 422
    assert admin.put('/api/admin/games/echoes-of-eden', json=payload(), headers=headers).status_code == 422
    assert admin.put('/api/admin/games/missing/archive', json={'isArchived': True}, headers=headers).status_code == 404
    assert admin.put('/api/admin/games/neon-rush/archive', json={'isArchived': 'true'}, headers=headers).status_code == 422
    for query in ('status=unknown', 'limit=101', 'offset=-1', 'q=' + 'a' * 101):
        assert admin.get('/api/admin/games?' + query).status_code == 422
    assert admin.get('/api/admin/games?q=%25').json()['total'] == 0
    assert admin.get('/api/admin/games').json()['total'] == 4


def test_role_preview_does_not_change_user_and_revocation_applies_to_existing_session(managers):
    admin, headers, player, _, _, engine = managers
    with Session(engine) as db:
        assert change_role(db, 'OrdinaryPlayer', 'admin') == ('OrdinaryPlayer', 'user', 'admin')
    assert player.get('/api/account').json()['role'] == 'user'
    with Session(engine) as db:
        change_role(db, 'AdminPlayer', 'user', apply=True)
    assert admin.get('/api/admin/games').status_code == 403
    assert admin.post('/api/admin/games', json=payload(), headers=headers).status_code == 403
    with Session(engine) as db, db.begin():
        user = db.scalar(select(User).where(User.email == 'admin@example.com'))
        user.role, user.is_active = 'admin', False
    assert admin.get('/api/admin/games').status_code == 401
