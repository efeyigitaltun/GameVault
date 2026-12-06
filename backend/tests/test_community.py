import pytest
from alembic import command
from app.game_list_models import PlayerListComment
from app.models import Game
from app.personal_models import ReviewLike
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from test_personal import players as players  # noqa: PLC0414


def review(client, headers):
    assert (
        client.put(
            '/api/me/reviews/echoes-of-eden',
            json={'rating': 4.5, 'text': 'Bir oyuncu incelemesi.'},
            headers=headers,
        ).status_code
        == 200
    )
    return client.get('/api/games/echoes-of-eden').json()['reviews'][0]


def player_list(client, headers, public=True):
    response = client.post(
        '/api/me/lists',
        json={'title': 'Favorilerim', 'isPublic': public, 'games': ['echoes-of-eden']},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    return response.json()['id']


def test_likes_are_idempotent_private_to_reader_and_cascade_on_review_delete(players):
    a, ha, b, hb, engine = players
    item = review(a, ha)
    path = f'/api/me/reviews/{item["id"]}/like'
    for _ in range(3):
        response = b.put(path, headers=hb)
        assert response.status_code == 200 and response.json() == {'liked': True, 'likeCount': 1}
    assert a.put(path, headers=ha).json()['likeCount'] == 2
    assert b.get('/api/me/review-likes?game=echoes-of-eden').json() == {'reviewIds': [item['id']]}
    assert a.get('/api/games/echoes-of-eden').json()['reviews'][0]['likeCount'] == 2
    assert b.delete(path, headers=hb).json() == {'liked': False, 'likeCount': 1}
    assert b.delete(path, headers=hb).json()['likeCount'] == 1
    a.delete('/api/me/reviews/echoes-of-eden', headers=ha)
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(ReviewLike)) == 0


def test_like_auth_csrf_archives_and_textless_reviews(players):
    a, ha, b, hb, engine = players
    item = review(a, ha)
    path = f'/api/me/reviews/{item["id"]}/like'
    assert b.put(path, headers={'Origin': hb['Origin']}).status_code == 403
    with TestClient(a.app) as guest:
        assert guest.put(path, headers=hb).status_code == 401
        assert guest.get('/api/me/review-likes?game=echoes-of-eden').status_code == 401
    assert b.put('/api/me/reviews/999999/like', headers=hb).status_code == 404
    assert b.put(path, headers=hb).status_code == 200
    with Session(engine) as db:
        db.scalar(select(Game).where(Game.slug == 'echoes-of-eden')).is_archived = True
        db.commit()
    assert b.put(path, headers=hb).status_code == 409
    assert b.delete(path, headers=hb).status_code == 200


def test_author_avatar_obeys_profile_privacy(players):
    a, ha, b, _, _ = players
    a.put('/api/account/avatar', json={'key': 'robot'}, headers=ha)
    review(a, ha)
    assert b.get('/api/games/echoes-of-eden').json()['reviews'][0]['authorAvatar'] is None
    a.put('/api/account/privacy', json={'isPublic': True, 'libraryIsPublic': False}, headers=ha)
    result = b.get('/api/games/echoes-of-eden').json()['reviews'][0]
    assert result['authorAvatar'] == {'key': 'robot', 'url': '/assets/avatars/robot.svg'}
    assert 'email' not in result


def test_list_comments_inherit_private_visibility_and_preserve_spoilers(players):
    a, ha, b, hb, _ = players
    list_id = player_list(a, ha, False)
    path = f'/api/lists/{list_id}/comments'
    assert b.get(path).status_code == 404
    assert (
        b.post(
            f'/api/me/lists/{list_id}/comments', json={'text': 'Private'}, headers=hb
        ).status_code
        == 404
    )
    own = a.post(f'/api/me/lists/{list_id}/comments', json={'text': 'Özel bir not'}, headers=ha)
    assert own.status_code == 201
    assert a.get(path).json()['total'] == 1
    a.put(
        f'/api/me/lists/{list_id}',
        json={'title': 'Açık liste', 'isPublic': True, 'games': ['echoes-of-eden']},
        headers=ha,
    )
    response = b.post(
        f'/api/me/lists/{list_id}/comments',
        json={'text': 'Bir spoiler', 'isSpoiler': True},
        headers=hb,
    )
    assert response.status_code == 201 and response.json()['isSpoiler']
    with TestClient(a.app) as guest:
        data = guest.get(path).json()
        assert data['total'] == 2 and data['items'][0]['isSpoiler']
        assert (
            guest.post(
                f'/api/me/lists/{list_id}/comments', json={'text': 'No'}, headers=hb
            ).status_code
            == 401
        )


def test_comment_editing_ownership_and_list_owner_moderation(players):
    a, ha, b, hb, _ = players
    list_id = player_list(a, ha)
    comment = b.post(
        f'/api/me/lists/{list_id}/comments', json={'text': 'İlk yorum'}, headers=hb
    ).json()
    path = f'/api/me/list-comments/{comment["id"]}'
    assert a.put(path, json={'text': 'Not mine'}, headers=ha).status_code == 404
    assert b.put(path, json={'text': 'Güncel yorum'}, headers=hb).json()['text'] == 'Güncel yorum'
    assert b.put(path, json={'text': '   '}, headers=hb).status_code == 422
    assert b.put(path, json={'text': 'x' * 2001}, headers=hb).status_code == 422
    assert b.delete(path, headers={'Origin': hb['Origin']}).status_code == 403
    assert a.delete(path, headers=ha).status_code == 204
    assert a.get(f'/api/lists/{list_id}/comments').json()['total'] == 0


def test_comment_author_can_retract_after_list_is_made_private(players):
    a, ha, b, hb, _ = players
    list_id = player_list(a, ha)
    comment = b.post(
        f'/api/me/lists/{list_id}/comments', json={'text': 'Düşüncem'}, headers=hb
    ).json()
    a.put(
        f'/api/me/lists/{list_id}',
        json={'title': 'Private', 'games': ['echoes-of-eden']},
        headers=ha,
    )
    path = f'/api/me/list-comments/{comment["id"]}'
    assert b.put(path, json={'text': 'Gizlide güncelle'}, headers=hb).status_code == 404
    assert b.delete(path, headers=hb).status_code == 204


def test_comment_pagination_validation_and_parent_delete(players):
    a, ha, _, _, engine = players
    list_id = player_list(a, ha)
    for i in range(21):
        assert (
            a.post(
                f'/api/me/lists/{list_id}/comments', json={'text': f'Yorum {i}'}, headers=ha
            ).status_code
            == 201
        )
    first = a.get(f'/api/lists/{list_id}/comments').json()
    second = a.get(f'/api/lists/{list_id}/comments?offset=20').json()
    assert first['total'] == 21 and len(first['items']) == 20 and len(second['items']) == 1
    assert first['items'][0]['text'] == 'Yorum 20' and second['items'][0]['text'] == 'Yorum 0'
    assert a.get(f'/api/lists/{list_id}/comments?limit=51').status_code == 422
    a.delete(f'/api/me/lists/{list_id}', headers=ha)
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(PlayerListComment)) == 0


def test_migration_downgrade_protects_feedback(players, catalog):
    a, ha, b, hb, engine = players
    item = review(a, ha)
    b.put(f'/api/me/reviews/{item["id"]}/like', headers=hb)
    with engine.begin() as connection:
        config = catalog[2]
        config.attributes['connection'] = connection
        with pytest.raises(RuntimeError, match='Export community feedback'):
            command.downgrade(config, '0012_player_lists')
