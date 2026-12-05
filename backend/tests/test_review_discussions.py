from alembic import command
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Game
from app.personal_models import Review, ReviewReply
from test_personal import players  # Two isolated accounts, same production auth checks.


def add_review(client, headers, rating=4.5, text='Bu oyunun keşif kısmını sevdim.'):
    response = client.put(
        '/api/me/reviews/echoes-of-eden', json={'rating': rating, 'text': text}, headers=headers
    )
    assert response.status_code == 200
    return client.get('/api/games/echoes-of-eden').json()['reviews'][0]['id']


def test_half_stars_survive_reload_aggregation_library_and_character(players):
    a, ha, b, hb, _ = players
    for rating in [0.5, 1.5, 2.5, 3.5, 4.5, 5]:
        add_review(a, ha, rating=rating)
        assert a.get('/api/me/games/echoes-of-eden').json()['review']['rating'] == rating
    add_review(a, ha, rating=4.5)
    add_review(b, hb, rating=3)
    game = a.get('/api/games/echoes-of-eden').json()
    assert game['rating'] == 3.8 and game['ratingCount'] == 2
    a.put('/api/me/library/echoes-of-eden', json={'status': 'playing'}, headers=ha)
    assert a.get('/api/me/library').json()['items'][0]['myRating'] == 4.5
    for slug in ['neon-rush', 'last-signal']:
        assert a.put(f'/api/me/reviews/{slug}', json={'rating': 4.5}, headers=ha).status_code == 200
    preferences = a.get('/api/me/character').json()['preferences']
    assert any(e['rating'] == 4.5 for p in preferences for e in p['evidence'])
    payload = a.get('/api/me/character/ai').json()['payload']
    assert payload['rating_scale']['minimum'] == 0.5
    assert payload['games'][0]['rating'] == 4.5


def test_reply_create_edit_ownership_spoiler_and_delete(players):
    a, ha, b, hb, engine = players
    review_id = add_review(a, ha)
    url = f'/api/me/reviews/{review_id}/replies'
    reply = b.post(url, json={'text': '  Katılıyorum.  ', 'isSpoiler': True}, headers=hb)
    assert reply.status_code == 201
    item = reply.json()
    assert item['text'] == 'Katılıyorum.' and item['author'] == 'PersonalB' and item['isSpoiler']
    assert 'userId' not in item
    public = f'/api/games/echoes-of-eden/reviews/{review_id}/replies'
    with TestClient(a.app) as guest:
        assert guest.get(public).json()['total'] == 1
        assert guest.get(public).headers['Cache-Control'] == 'no-store'
        assert guest.post(url, json={'text': 'guest'}, headers=ha).status_code == 401
    assert a.get('/api/games/echoes-of-eden').json()['reviews'][0]['replyCount'] == 1
    own_url = f'/api/me/replies/{item["id"]}'
    assert a.put(own_url, json={'text': 'Not mine'}, headers=ha).status_code == 404
    assert a.delete(own_url, headers=ha).status_code == 404
    assert b.put(own_url, json={'text': 'Düzenlendi'}, headers=hb).json()['text'] == 'Düzenlendi'
    assert b.delete(own_url, headers=hb).status_code == 204
    assert a.get(public).json()['items'] == []
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(ReviewReply)) == 0
        assert db.scalar(select(func.count()).select_from(Review)) == 1


def test_reply_validation_visibility_pagination_and_throttle(players):
    a, ha, b, hb, engine = players
    review_id = add_review(a, ha)
    url = f'/api/me/reviews/{review_id}/replies'
    for data in [
        {'text': ''},
        {'text': '   '},
        {'text': 'x' * 2001},
        {'text': 'hello', 'userId': 1},
    ]:
        assert b.post(url, json=data, headers=hb).status_code == 422
    assert (
        b.post(url, json={'text': 'No CSRF'}, headers={'Origin': ha['Origin']}).status_code == 403
    )
    assert (
        b.post(
            url, json={'text': 'Wrong origin'}, headers={**hb, 'Origin': 'https://attacker.example'}
        ).status_code
        == 403
    )
    assert (
        b.post('/api/me/reviews/999999/replies', json={'text': 'Missing'}, headers=hb).status_code
        == 404
    )
    for i in range(30):
        assert b.post(url, json={'text': f'Yanıt {i}'}, headers=hb).status_code == 201
    assert b.post(url, json={'text': 'Too many'}, headers=hb).status_code == 429
    public = f'/api/games/echoes-of-eden/reviews/{review_id}/replies'
    first = a.get(public, params={'limit': 20}).json()
    second = a.get(public, params={'offset': 20}).json()
    assert first['total'] == 30 and len(first['items']) == 20 and len(second['items']) == 10
    assert first['items'][-1]['id'] < second['items'][0]['id']
    assert a.get(public.replace('echoes-of-eden', 'neon-rush')).status_code == 404
    with Session(engine) as db, db.begin():
        db.scalar(select(Game).where(Game.slug == 'echoes-of-eden')).is_archived = True
    with TestClient(a.app) as guest:
        assert guest.get(public).status_code == 404
    assert a.get(public).status_code == 200
    assert a.post(url, json={'text': 'Archived'}, headers=ha).status_code == 409
    # Removing the review also removes its discussion, without changing other ratings.
    assert a.delete('/api/me/reviews/echoes-of-eden', headers=ha).status_code == 204
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(ReviewReply)) == 0


def test_rating_only_review_cannot_have_public_discussion(players):
    a, ha, b, hb, engine = players
    add_review(a, ha)
    with Session(engine) as db:
        review_id = db.scalar(select(Review.id))
    a.put('/api/me/reviews/echoes-of-eden', json={'rating': 2.5}, headers=ha)
    assert (
        b.post(
            f'/api/me/reviews/{review_id}/replies', json={'text': 'No text'}, headers=hb
        ).status_code
        == 404
    )
    assert b.get(f'/api/games/echoes-of-eden/reviews/{review_id}/replies').status_code == 404


def test_migration_preserves_existing_integer_reviews(players, catalog):
    a, ha, _, _, engine = players
    review_id = add_review(a, ha, rating=4)
    _, _, config = catalog
    with engine.begin() as connection:
        config.attributes['connection'] = connection
        command.downgrade(config, '0010_game_covers')
        command.upgrade(config, 'head')
    review = a.get('/api/games/echoes-of-eden').json()['reviews'][0]
    assert (
        review['id'] == review_id
        and review['rating'] == 4
        and review['text'] == 'Bu oyunun keşif kısmını sevdim.'
    )
