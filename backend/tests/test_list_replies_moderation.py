import pytest
from alembic import command
from app.auth_models import Profile
from app.game_list_models import PlayerListCommentReply
from app.personal_models import Review, ReviewLike, ReviewReply
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from test_admin import managers as managers  # noqa: PLC0414


def discussion(admin, headers, player, player_headers):
    created = admin.post(
        '/api/me/lists',
        json={'title': 'Bir liste', 'isPublic': True, 'games': ['echoes-of-eden']},
        headers=headers,
    )
    assert created.status_code == 201
    list_id = created.json()['id']
    root = player.post(
        f'/api/me/lists/{list_id}/comments', json={'text': 'Bir yorum'}, headers=player_headers
    )
    assert root.status_code == 201
    return list_id, root.json()['id']


def test_list_replies_ownership_spoilers_names_and_parent_cascade(managers):
    a, ha, b, hb, guest, engine = managers
    list_id, comment_id = discussion(a, ha, b, hb)
    post = f'/api/me/list-comments/{comment_id}/replies'
    response = a.post(post, json={'text': '  Bir yanıt  ', 'isSpoiler': True}, headers=ha)
    assert response.status_code == 201
    item = response.json()
    assert item['text'] == 'Bir yanıt' and item['isSpoiler']
    path = f'/api/lists/{list_id}/comments/{comment_id}/replies'
    assert guest.get(path).json()['total'] == 1
    assert guest.get(path).headers['cache-control'] == 'no-store'
    assert guest.post(post, json={'text': 'Guest'}, headers=ha).status_code == 401
    assert (
        b.post(post, json={'text': 'No CSRF'}, headers={'Origin': hb['Origin']}).status_code == 403
    )
    own = f'/api/me/list-replies/{item["id"]}'
    assert b.put(own, json={'text': 'Not mine'}, headers=hb).status_code == 404
    assert b.delete(own, headers=hb).status_code == 404
    assert a.put(own, json={'text': 'Güncel'}, headers=ha).json()['text'] == 'Güncel'
    a.put('/api/account/profile', json={'displayName': 'Yeni görünen ad', 'bio': ''}, headers=ha)
    assert guest.get(path).json()['items'][0]['authorDisplayName'] == 'Yeni görünen ad'
    assert b.get(f'/api/lists/{list_id}/comments').json()['items'][0]['replyCount'] == 1
    assert b.delete(f'/api/me/list-comments/{comment_id}', headers=hb).status_code == 204
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(PlayerListCommentReply)) == 0


def test_private_list_replies_cannot_be_read_or_forged_but_author_can_retract(managers):
    a, ha, b, hb, guest, _ = managers
    list_id, comment_id = discussion(a, ha, b, hb)
    item = b.post(
        f'/api/me/list-comments/{comment_id}/replies', json={'text': 'Bir yanıt'}, headers=hb
    ).json()
    a.put(
        f'/api/me/lists/{list_id}',
        json={'title': 'Özel liste', 'isPublic': False, 'games': ['echoes-of-eden']},
        headers=ha,
    )
    path = f'/api/lists/{list_id}/comments/{comment_id}/replies'
    assert a.get(path).json()['total'] == 1
    for client in [b, guest]:
        assert client.get(path).status_code == 404
    assert (
        b.post(
            f'/api/me/list-comments/{comment_id}/replies', json={'text': 'Gizliye'}, headers=hb
        ).status_code
        == 404
    )
    assert (
        b.put(
            f'/api/me/list-replies/{item["id"]}', json={'text': 'Güncelle'}, headers=hb
        ).status_code
        == 404
    )
    assert b.delete(f'/api/me/list-replies/{item["id"]}', headers=hb).status_code == 204


def test_reply_pagination_validation_and_parent_matching(managers):
    a, ha, b, hb, guest, engine = managers
    list_id, comment_id = discussion(a, ha, b, hb)
    for payload in [
        {'text': ''},
        {'text': ' '},
        {'text': 'x' * 2001},
        {'text': 'Hello', 'userId': 1},
    ]:
        assert (
            b.post(
                f'/api/me/list-comments/{comment_id}/replies', json=payload, headers=hb
            ).status_code
            == 422
        )
    with Session(engine) as db, db.begin():
        profile = db.scalar(select(Profile).where(Profile.username == 'OrdinaryPlayer'))
        db.add_all(
            [
                PlayerListCommentReply(
                    comment_id=comment_id, user_id=profile.user_id, text=f'Yanıt {i}'
                )
                for i in range(25)
            ]
        )
    path = f'/api/lists/{list_id}/comments/{comment_id}/replies'
    first = guest.get(path).json()
    second = guest.get(path + '?offset=20').json()
    assert first['total'] == 25 and len(first['items']) == 20 and len(second['items']) == 5
    assert first['items'][-1]['id'] < second['items'][0]['id']
    assert (
        guest.get(path.replace(f'/lists/{list_id}/', f'/lists/{list_id + 1}/')).status_code == 404
    )
    assert guest.get(path + '?limit=51').status_code == 422
    assert a.get(f'/api/lists/{list_id}/comments').json()['items'][0]['replyCount'] == 25
    assert a.delete(f'/api/me/lists/{list_id}', headers=ha).status_code == 204
    assert guest.get(path).status_code == 404


@pytest.mark.parametrize('kind', ['reviews', 'review_replies', 'list_comments', 'list_replies'])
def test_moderation_permissions_search_delete_and_preserved_ratings(managers, kind):
    a, ha, b, hb, guest, engine = managers
    b.put(
        '/api/me/reviews/echoes-of-eden', json={'rating': 4.5, 'text': 'Denetim örneği'}, headers=hb
    )
    review_id = guest.get('/api/games/echoes-of-eden').json()['reviews'][0]['id']
    reply = a.post(
        f'/api/me/reviews/{review_id}/replies', json={'text': 'Denetim yanıtı'}, headers=ha
    ).json()
    a.put(f'/api/me/reviews/{review_id}/like', headers=ha)
    _list_id, comment_id = discussion(a, ha, b, hb)
    list_reply = b.post(
        f'/api/me/list-comments/{comment_id}/replies',
        json={'text': 'Denetim liste yanıtı'},
        headers=hb,
    ).json()
    item_id = {
        'reviews': review_id,
        'review_replies': reply['id'],
        'list_comments': comment_id,
        'list_replies': list_reply['id'],
    }[kind]
    read = f'/api/admin/moderation?kind={kind}'
    path = f'/api/admin/moderation/{kind}/{item_id}'
    assert guest.get(read).status_code == 401
    assert b.get(read).status_code == 403
    assert b.delete(path, headers={**hb, 'X-Role': 'admin'}).status_code == 403
    assert a.delete(path, headers={'Origin': ha['Origin']}).status_code == 403
    result = a.get(read).json()
    assert result['total'] == 1 and result['items'][0]['id'] == item_id
    assert 'email' not in result['items'][0]
    assert a.get(read + '&q=impossiblematch').json()['total'] == 0
    assert a.get(read + '&q=Player').json()['total'] == 1
    assert a.get(read + '&q=%25').json()['total'] == 0
    assert a.delete(path, headers=ha).status_code == 204
    assert a.get(read).json()['total'] == 0
    game = guest.get('/api/games/echoes-of-eden').json()
    assert game['rating'] == 4.5 and game['ratingCount'] == 1
    with Session(engine) as db:
        assert db.scalar(select(Review)).rating == 4.5
        if kind == 'reviews':
            assert db.scalar(select(Review)).text == ''
            assert db.scalar(select(func.count()).select_from(ReviewReply)) == 0
            assert db.scalar(select(func.count()).select_from(ReviewLike)) == 0
        if kind == 'list_comments':
            assert db.scalar(select(func.count()).select_from(PlayerListCommentReply)) == 0
    assert a.delete(path, headers=ha).status_code == 404


def test_new_migration_preserves_existing_comments_and_guards_reply_downgrade(managers, catalog):
    a, ha, b, hb, _, engine = managers
    list_id, comment_id = discussion(a, ha, b, hb)
    config = catalog[2]
    with engine.begin() as connection:
        config.attributes['connection'] = connection
        command.downgrade(config, '0018_missing_story_times')
        command.upgrade(config, 'head')
    assert a.get(f'/api/lists/{list_id}/comments').json()['items'][0]['text'] == 'Bir yorum'
    assert (
        b.post(
            f'/api/me/list-comments/{comment_id}/replies',
            json={'text': 'Korunacak yanıt'},
            headers=hb,
        ).status_code
        == 201
    )
    with engine.begin() as connection:
        config.attributes['connection'] = connection
        with pytest.raises(RuntimeError, match='Export list comment replies'):
            command.downgrade(config, '0018_missing_story_times')
