from alembic import command
from app.models import Game
from app.personal_models import LibraryEntry
from sqlalchemy import select
from sqlalchemy.orm import Session
from test_admin import managers as managers  # noqa: PLC0414
from test_admin import payload
from test_personal import players as players  # noqa: PLC0414


def test_completion_requires_campaign_even_when_request_is_forged(players):
    client, headers, _, _, _ = players
    assert client.get('/api/games/neon-rush').json()['supportsCompletion'] is False
    response = client.put(
        '/api/me/library/neon-rush', json={'status': 'completed'}, headers=headers
    )
    assert response.status_code == 422
    assert client.get('/api/me/library').json()['total'] == 0
    assert (
        client.put(
            '/api/me/library/neon-rush', json={'status': 'playing'}, headers=headers
        ).status_code
        == 200
    )
    assert (
        client.put(
            '/api/me/library/neon-rush', json={'status': 'completed'}, headers=headers
        ).status_code
        == 422
    )
    assert client.get('/api/me/games/neon-rush').json()['status'] == 'playing'
    assert (
        client.put(
            '/api/me/library/echoes-of-eden', json={'status': 'completed'}, headers=headers
        ).status_code
        == 200
    )


def test_campaign_control_is_explicit_and_admin_only(managers):
    admin, headers, member, member_headers, _, _ = managers
    data = payload(mode='Çevrimiçi çok oyunculu', supportsCompletion=True)
    assert admin.post('/api/admin/games', json=data, headers=headers).status_code == 201
    # Online co-op can still have a campaign; mode alone must not determine completion.
    assert (
        member.put(
            '/api/me/library/new-adventure', json={'status': 'completed'}, headers=member_headers
        ).status_code
        == 200
    )
    data['supportsCompletion'] = False
    assert (
        member.put('/api/admin/games/new-adventure', json=data, headers=member_headers).status_code
        == 403
    )
    assert (
        admin.put('/api/admin/games/new-adventure', json=data, headers=headers).status_code == 200
    )
    assert member.get('/api/me/games/new-adventure').json()['status'] == 'completed'
    assert (
        member.put(
            '/api/me/library/new-adventure', json={'status': 'completed'}, headers=member_headers
        ).status_code
        == 422
    )
    assert (
        member.put(
            '/api/me/library/new-adventure', json={'status': 'paused'}, headers=member_headers
        ).status_code
        == 200
    )
    assert (
        admin.put(
            '/api/admin/games/new-adventure',
            json={**data, 'supportsCompletion': 'yes'},
            headers=headers,
        ).status_code
        == 422
    )


def test_migration_backfills_campaigns_and_preserves_player_history(catalog, players):
    client, headers, _, _, engine = players
    client.put('/api/me/library/neon-rush', json={'status': 'playing'}, headers=headers)
    with Session(engine) as db:
        db.scalar(select(LibraryEntry)).status = 'completed'
        game = db.scalar(select(Game).where(Game.slug == 'echoes-of-eden'))
        game.slug, game.title = 'elden-ring', 'ELDEN RING'
        db.commit()
    config = catalog[2]
    for target in ['0014_console_platforms', 'head']:
        with engine.begin() as connection:
            config.attributes['connection'] = connection
            (command.upgrade if target == 'head' else command.downgrade)(config, target)
    assert client.get('/api/games/elden-ring').json()['supportsCompletion'] is True
    assert client.get('/api/games/neon-rush').json()['supportsCompletion'] is False
    assert client.get('/api/me/games/neon-rush').json()['status'] == 'completed'
