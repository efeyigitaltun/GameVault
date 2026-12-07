import json
from pathlib import Path

import pytest
from alembic import command
from app.models import Game
from sqlalchemy import select, text
from sqlalchemy.orm import Session
from test_admin import managers as managers  # noqa: PLC0414
from test_admin import payload


def test_story_time_is_admin_managed_sourced_and_campaign_only(managers):
    admin, headers, member, member_headers, guest, _ = managers
    data = payload(mainStoryHours=12.5, storyTimeSource='https://example.com/game')
    assert member.post('/api/admin/games', json=data, headers=member_headers).status_code == 403
    response = admin.post('/api/admin/games', json=data, headers=headers)
    assert response.status_code == 201
    assert guest.get('/api/games/new-adventure').json()['storyTime'] == {
        'hours': 12.5,
        'source': 'https://example.com/game',
    }
    # A client predating the new fields can edit the description without losing the estimate.
    assert (
        admin.put(
            '/api/admin/games/new-adventure', json=payload(about='Yeni açıklama'), headers=headers
        ).status_code
        == 200
    )
    assert guest.get('/api/games/new-adventure').json()['storyTime']['hours'] == 12.5
    cleared = payload(mainStoryHours=None, storyTimeSource=None)
    assert (
        admin.put('/api/admin/games/new-adventure', json=cleared, headers=headers).status_code
        == 200
    )
    assert guest.get('/api/games/new-adventure').json()['storyTime'] is None
    assert guest.get('/api/games/neon-rush').json()['storyTime'] is None


@pytest.mark.parametrize(
    'updates',
    [
        {'mainStoryHours': 0, 'storyTimeSource': 'https://example.com'},
        {'mainStoryHours': -1, 'storyTimeSource': 'https://example.com'},
        {'mainStoryHours': 10001, 'storyTimeSource': 'https://example.com'},
        {'mainStoryHours': 12.5},
        {'storyTimeSource': 'https://example.com'},
        {'mainStoryHours': 12, 'storyTimeSource': 'javascript:alert(1)'},
        {'mainStoryHours': 12, 'storyTimeSource': 'https://user:password@example.com'},
        {'mainStoryHours': 12, 'storyTimeSource': 'file:///C:/test'},
        {
            'mainStoryHours': 12,
            'storyTimeSource': 'https://example.com',
            'supportsCompletion': False,
        },
    ],
)
def test_story_time_rejects_invalid_or_unsourced_estimates(managers, updates):
    admin, headers, *_ = managers
    assert (
        admin.post('/api/admin/games', json=payload(**updates), headers=headers).status_code == 422
    )


def test_migration_backfills_only_matching_campaign_and_preserves_records(catalog):
    client, engine, config = catalog
    with Session(engine) as db:
        game = db.scalar(select(Game).where(Game.slug == 'echoes-of-eden'))
        game.slug, game.title = 'cyberpunk-2077', 'Cyberpunk 2077'
        other = db.scalar(select(Game).where(Game.slug == 'ashen-crown'))
        other.slug, other.title = 'elden-ring', 'Yöneticinin farklı sürümü'
        db.commit()
    with engine.begin() as connection:
        config.attributes['connection'] = connection
        command.downgrade(config, '0015_completion_support')
        before = {
            table: connection.execute(text(f'SELECT count(*) FROM {table}')).scalar()
            for table in ('games', 'users', 'user_library', 'reviews')
        }
    for _ in range(2):
        with engine.begin() as connection:
            config.attributes['connection'] = connection
            command.upgrade(config, 'head')
        assert client.get('/api/games/cyberpunk-2077').json()['storyTime']['hours'] == 26
        assert client.get('/api/games/elden-ring').json()['storyTime'] is None
    with engine.begin() as connection:
        after = {
            table: connection.execute(text(f'SELECT count(*) FROM {table}')).scalar()
            for table in before
        }
    assert before == after
    data = json.loads(
        (Path(__file__).resolve().parents[1] / 'migrations/data/0016_story_times.json').read_text(
            encoding='utf-8'
        )
    )
    assert all(row['source'].startswith('https://') and row['hours'] > 0 for row in data)
    assert len(data) == len({row['slug'] for row in data})
