import pytest
from account_helpers import register_and_login
from app.models import Game
from app.personal_models import LibraryEntry, Review
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

ORIGIN = {'Origin': 'http://127.0.0.1:5173'}


@pytest.fixture
def players(catalog):
    first, engine, _ = catalog
    def signup(client, name):
        response = register_and_login(client, json={'username': name, 'email': f'{name.lower()}@example.com', 'password': 'A long personal test passphrase!'}, headers=ORIGIN)
        assert response.status_code == 200
        return {**ORIGIN, 'X-CSRF-Token': response.json()['csrfToken']}
    first_headers = signup(first, 'PersonalA')
    with TestClient(first.app) as second:
        second_headers = signup(second, 'PersonalB')
        yield first, first_headers, second, second_headers, engine


def test_library_upsert_all_states_and_filters(players):
    a, headers, _, _, engine = players
    assert a.get('/api/me/library').json()['items'] == []
    for status in ('want_to_play', 'playing', 'completed', 'paused', 'dropped'):
        response = a.put('/api/me/library/echoes-of-eden', json={'status': status}, headers=headers)
        assert response.status_code == 200 and response.json()['status'] == status
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(LibraryEntry)) == 1
    a.put('/api/me/library/ashen-crown', json={'status': 'completed'}, headers=headers)
    result = a.get('/api/me/library', params={'status': 'completed', 'q': 'ASHEN'}).json()
    assert result['total'] == 1 and result['items'][0]['game']['slug'] == 'ashen-crown'
    assert result['counts']['dropped'] == result['counts']['completed'] == 1
    assert a.get('/api/me/stats').json() == {'libraryCount': 2, 'completedCount': 1, 'ratingCount': 0, 'reviewCount': 0}


def test_ownership_and_forged_user_id_are_rejected(players):
    a, ha, b, hb, _ = players
    a.put('/api/me/library/echoes-of-eden', json={'status': 'playing'}, headers=ha)
    a.put('/api/me/reviews/echoes-of-eden', json={'rating': 5, 'text': 'Mine'}, headers=ha)
    assert b.get('/api/me/library').json()['total'] == 0
    assert b.get('/api/me/games/echoes-of-eden').json() == {'status': None, 'review': None}
    assert b.put('/api/me/library/echoes-of-eden', json={'status': 'completed', 'userId': 1}, headers=hb).status_code == 422
    b.delete('/api/me/library/echoes-of-eden', headers=hb)
    b.delete('/api/me/reviews/echoes-of-eden', headers=hb)
    state = a.get('/api/me/games/echoes-of-eden').json()
    assert state['status'] == 'playing' and state['review']['text'] == 'Mine'


def test_real_rating_aggregates_and_textless_rating(players):
    a, ha, b, hb, engine = players
    assert a.put('/api/me/reviews/echoes-of-eden', json={'rating': 2}, headers=ha).status_code == 200
    game = a.get('/api/games/echoes-of-eden').json()
    assert game['rating'] == 2 and game['ratingCount'] == 1 and not game['isDemoRating']
    assert game['reviews'] == [] and game['reviewCount'] == 0
    a.put('/api/me/reviews/echoes-of-eden', json={'rating': 5, 'text': '  A real spoiler  ', 'isSpoiler': True}, headers=ha)
    b.put('/api/me/reviews/echoes-of-eden', json={'rating': 4}, headers=hb)
    game = a.get('/api/games/echoes-of-eden').json()
    assert game['rating'] == 4.5 and game['ratingCount'] == 2 and game['reviewCount'] == 1
    assert game['reviews'][0]['text'] == 'A real spoiler' and game['reviews'][0]['isSpoiler']
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(Review)) == 2


def test_removing_library_preserves_review_and_deleting_rating_recalculates(players):
    a, headers, _, _, _ = players
    a.put('/api/me/library/echoes-of-eden', json={'status': 'playing'}, headers=headers)
    a.put('/api/me/reviews/echoes-of-eden', json={'rating': 3, 'text': 'Keep this review'}, headers=headers)
    assert a.delete('/api/me/library/echoes-of-eden', headers=headers).status_code == 204
    assert a.get('/api/me/games/echoes-of-eden').json()['review']['text'] == 'Keep this review'
    assert a.get('/api/me/stats').json()['ratingCount'] == 1
    assert a.delete('/api/me/reviews/echoes-of-eden', headers=headers).status_code == 204
    game = a.get('/api/games/echoes-of-eden').json()
    assert game['ratingCount'] == 0 and game['reviewCount'] == 0 and game['isDemoRating']


def test_private_requests_require_session_origin_and_csrf(catalog, players):
    a, headers, _, _, _ = players
    assert a.put('/api/me/library/echoes-of-eden', json={'status': 'playing'}, headers=ORIGIN).status_code == 403
    assert a.put('/api/me/reviews/echoes-of-eden', json={'rating': 4}, headers={**headers, 'Origin': 'https://attacker.example'}).status_code == 403
    with TestClient(a.app) as guest:
        assert guest.get('/api/me/library').status_code == 401
        assert guest.get('/api/me/stats').status_code == 401
        assert guest.get('/api/me/character').status_code == 401
        assert guest.put('/api/me/reviews/echoes-of-eden', json={'rating': 4}, headers=headers).status_code == 401
        assert guest.delete('/api/me/library/echoes-of-eden', headers=headers).status_code == 401


def test_invalid_ratings_and_status_never_write(players):
    a, headers, _, _, _ = players
    for rating in (0, 6, 2.25, 0.25, '3', True):
        assert a.put('/api/me/reviews/echoes-of-eden', json={'rating': rating}, headers=headers).status_code == 422
    assert a.put('/api/me/reviews/echoes-of-eden', json={'rating': 3, 'text': 'x' * 5001}, headers=headers).status_code == 422
    assert a.put('/api/me/library/echoes-of-eden', json={'status': 'invalid'}, headers=headers).status_code == 422
    assert a.get('/api/me/games/echoes-of-eden').json() == {'status': None, 'review': None}


def test_archived_history_stays_readable_only_for_owner(players):
    a, headers, b, _, engine = players
    a.put('/api/me/library/echoes-of-eden', json={'status': 'completed'}, headers=headers)
    with Session(engine) as db, db.begin():
        db.scalar(select(Game).where(Game.slug == 'echoes-of-eden')).is_archived = True
    assert a.get('/api/me/library').json()['items'][0]['game']['isArchived']
    assert a.get('/api/games/echoes-of-eden').status_code == 200
    assert b.get('/api/games/echoes-of-eden').status_code == 404
    assert a.put('/api/me/reviews/echoes-of-eden', json={'rating': 5}, headers=headers).status_code == 409
    assert a.delete('/api/me/library/echoes-of-eden', headers=headers).status_code == 204


def test_character_is_private_and_updates_with_rating_edit_delete_and_archive(players):
    a, headers, b, _, engine = players
    empty = a.get('/api/me/character')
    assert empty.status_code == 200 and empty.headers['Cache-Control'] == 'no-store'
    assert empty.json()['status'] == 'insufficient' and empty.json()['ratingCount'] == 0
    for slug, rating in [('echoes-of-eden', 5), ('neon-rush', 2), ('last-signal', 4)]:
        assert a.put(f'/api/me/reviews/{slug}', json={'rating': rating}, headers=headers).status_code == 200
    # Re-saving the same game does not count as another rated game.
    a.put('/api/me/reviews/last-signal', json={'rating': 5}, headers=headers)
    result = a.get('/api/me/character').json()
    assert result['status'] == 'ready' and result['ratingCount'] == 3
    assert result['preferences'][0]['key'] == 'exploration'
    assert result['preferences'][0]['strength'] == 'trend'
    assert all(item['key'] != 'competition' for item in result['preferences'])
    # Query parameters cannot select a different user's private data.
    assert b.get('/api/me/character?userId=1').json()['ratingCount'] == 0
    with Session(engine) as db, db.begin():
        db.scalar(select(Game).where(Game.slug == 'echoes-of-eden')).is_archived = True
    assert a.get('/api/me/character').json() == result
    a.put('/api/me/reviews/last-signal', json={'rating': 1}, headers=headers)
    changed = a.get('/api/me/character').json()
    exploration = next(item for item in changed['preferences'] if item['key'] == 'exploration')
    assert exploration['strength'] == 'hint' and len(exploration['evidence']) == 1
    a.delete('/api/me/reviews/last-signal', headers=headers)
    result = a.get('/api/me/character').json()
    assert result['status'] == 'insufficient' and result['ratingCount'] == 2 and result['preferences'] == []
