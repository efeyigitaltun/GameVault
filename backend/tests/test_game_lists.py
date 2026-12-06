from alembic import command
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.game_list_models import PlayerList, PlayerListGame, PlayerListRating
from app.models import Game
from test_personal import players as players  # noqa: F401


def payload(**changes):
    return {'title': 'Hikâyeli oyunlar', 'description': 'Favorilerim', 'games': ['neon-rush', 'echoes-of-eden'], **changes}


def create(client, headers, **changes):
    response = client.post('/api/me/lists', json=payload(**changes), headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def test_private_default_and_explicit_publication(players):
    a, ha, b, _, _ = players
    row = create(a, ha)
    assert not row['isPublic'] and row['isOwner']
    assert [g['slug'] for g in row['games']] == ['neon-rush', 'echoes-of-eden']
    assert b.get(f'/api/lists/{row["id"]}').status_code == 404
    assert b.get('/api/lists').json()['items'] == []
    assert a.get('/api/lists?scope=mine').json()['total'] == 1
    response = a.put(f'/api/me/lists/{row["id"]}', json=payload(isPublic=True), headers=ha)
    assert response.status_code == 200
    with TestClient(a.app) as guest:
        public = guest.get(f'/api/lists/{row["id"]}').json()
        assert public['author'] == 'PersonalA' and not public['isOwner']
        assert guest.get('/api/lists').json()['total'] == 1
        assert guest.get('/api/lists?scope=mine').status_code == 401
    assert 'email' not in public and 'userId' not in public


def test_ownership_origin_and_session_are_enforced(players):
    a, ha, b, hb, _ = players
    row = create(a, ha, isPublic=True)
    path = f'/api/me/lists/{row["id"]}'
    assert b.put(path, json=payload(), headers=hb).status_code == 404
    assert b.delete(path, headers=hb).status_code == 404
    assert a.put(path, json=payload(), headers={'Origin': ha['Origin']}).status_code == 403
    assert a.delete(path, headers={**ha, 'Origin': 'https://bad.example'}).status_code == 403
    with TestClient(a.app) as guest:
        assert guest.post('/api/me/lists', json=payload(), headers=ha).status_code == 401
        assert guest.put(path + '/rating', json={'rating': 4}, headers=hb).status_code == 401
    assert a.get(f'/api/lists/{row["id"]}').status_code == 200


def test_rating_is_one_per_reader_and_accepts_half_stars(players):
    a, ha, b, hb, engine = players
    row = create(a, ha, isPublic=True)
    path = f'/api/me/lists/{row["id"]}/rating'
    assert a.put(path, json={'rating': 5}, headers=ha).status_code == 409
    for rating in [0.5, 4.5, 5]:
        result = b.put(path, json={'rating': rating}, headers=hb)
        assert result.status_code == 200, result.text
        assert result.json()['rating'] == result.json()['myRating'] == rating
        assert result.json()['ratingCount'] == 1
    assert a.get(f'/api/lists/{row["id"]}').json()['myRating'] is None
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(PlayerListRating)) == 1
    assert b.delete(path, headers=hb).status_code == 204
    detail = a.get(f'/api/lists/{row["id"]}').json()
    assert detail['rating'] is None and detail['ratingCount'] == 0


@pytest.mark.parametrize('rating', [0, 5.5, 3.2, True, '4.5'])
def test_invalid_ratings_rejected(players, rating):
    a, ha, b, hb, _ = players
    row = create(a, ha, isPublic=True)
    assert b.put(f'/api/me/lists/{row["id"]}/rating', json={'rating': rating}, headers=hb).status_code == 422


def test_list_validation_and_atomic_failed_update(players):
    a, ha, _, _, _ = players
    for changes in [{'title': ' '}, {'games': []}, {'games': ['neon-rush'] * 2}, {'games': ['missing']}, {'games': ['x'] * 101}, {'userId': 9}, {'isPublic': 'true'}]:
        assert a.post('/api/me/lists', json=payload(**changes), headers=ha).status_code == 422
    row = create(a, ha)
    assert a.put(f'/api/me/lists/{row["id"]}', json=payload(title='Changed', games=['missing']), headers=ha).status_code == 422
    detail = a.get(f'/api/lists/{row["id"]}').json()
    assert detail['title'] == row['title'] and detail['gameCount'] == 2


def test_archived_games_hidden_for_readers_but_preserved_for_owner(players):
    a, ha, b, hb, engine = players
    row = create(a, ha, isPublic=True)
    with Session(engine) as db:
        db.scalar(select(Game).where(Game.slug == 'neon-rush')).is_archived = True
        db.commit()
    assert a.get(f'/api/lists/{row["id"]}').json()['gameCount'] == 2
    assert b.get(f'/api/lists/{row["id"]}').json()['gameCount'] == 1
    assert a.put(f'/api/me/lists/{row["id"]}', json=payload(isPublic=True), headers=ha).status_code == 200
    assert b.post('/api/me/lists', json=payload(), headers=hb).status_code == 422


def test_unpublishing_hides_list_and_reader_can_retract_old_vote(players):
    a, ha, b, hb, _ = players
    row = create(a, ha, isPublic=True)
    path = f'/api/me/lists/{row["id"]}/rating'
    assert b.put(path, json={'rating': 4}, headers=hb).status_code == 200
    assert a.put(f'/api/me/lists/{row["id"]}', json=payload(), headers=ha).status_code == 200
    assert b.get(f'/api/lists/{row["id"]}').status_code == 404
    assert b.put(path, json={'rating': 3}, headers=hb).status_code == 404
    assert b.delete(path, headers=hb).status_code == 204


def test_deleting_list_cascades_only_its_entries_and_votes(players):
    a, ha, b, hb, engine = players
    row = create(a, ha, isPublic=True)
    b.put(f'/api/me/lists/{row["id"]}/rating', json={'rating': 4.5}, headers=hb)
    assert a.delete(f'/api/me/lists/{row["id"]}', headers=ha).status_code == 204
    assert a.get(f'/api/lists/{row["id"]}').status_code == 404
    with Session(engine) as db:
        for model in [PlayerList, PlayerListGame, PlayerListRating]:
            assert db.scalar(select(func.count()).select_from(model)) == 0
        assert db.scalar(select(func.count()).select_from(Game)) > 0


def test_pagination_order_and_downgrade_safety(catalog, players):
    a, ha, _, _, engine = players
    first = create(a, ha, isPublic=True, title='First')
    second = create(a, ha, isPublic=True, title='Second')
    result = a.get('/api/lists?limit=1&offset=1').json()
    assert result['total'] == 2 and result['items'][0]['id'] == first['id']
    reordered = a.put(f'/api/me/lists/{second["id"]}', json=payload(games=['echoes-of-eden','neon-rush']), headers=ha).json()
    assert reordered['games'][0]['slug'] == 'echoes-of-eden'
    config = catalog[2]
    with engine.begin() as connection:
        config.attributes['connection'] = connection
        with pytest.raises(RuntimeError, match='Export player lists'):
            command.downgrade(config, '0011_review_discussions')
