import json
from pathlib import Path

from alembic import command
from app.models import Game, Platform
from sqlalchemy import select
from sqlalchemy.orm import Session, defer


def test_console_backfill_preserves_editions_admin_values_and_filters(catalog):
    client, engine, config = catalog
    data = json.loads(
        (
            Path(__file__).resolve().parents[1] / 'migrations/data/0014_console_platforms.json'
        ).read_text(encoding='utf-8')
    )
    entries = {entry['slug']: entry for entry in data['games']}
    with engine.begin() as connection:
        config.attributes['connection'] = connection
        command.downgrade(config, '0013_community_feedback')
    with Session(engine) as db:
        cyberpunk = db.scalar(
            select(Game)
            .options(
                defer(Game.backdrop_mode),
                defer(Game.backdrop_version),
                defer(Game.supports_completion),
                defer(Game.main_story_hours),
                defer(Game.story_time_source),
            )
            .where(Game.slug == 'echoes-of-eden')
        )
        cyberpunk.slug, cyberpunk.title = 'cyberpunk-2077', entries['cyberpunk-2077']['title']
        cyberpunk.platforms.append(Platform(name='Özel yönetici platformu'))
        spider = db.scalar(
            select(Game)
            .options(
                defer(Game.backdrop_mode),
                defer(Game.backdrop_version),
                defer(Game.supports_completion),
                defer(Game.main_story_hours),
                defer(Game.story_time_source),
            )
            .where(Game.slug == 'neon-rush')
        )
        spider.slug = 'marvels-spider-man-remastered'
        spider.title = entries[spider.slug]['title']
        changed_edition = db.scalar(
            select(Game)
            .options(
                defer(Game.backdrop_mode),
                defer(Game.backdrop_version),
                defer(Game.supports_completion),
                defer(Game.main_story_hours),
                defer(Game.story_time_source),
            )
            .where(Game.slug == 'ashen-crown')
        )
        changed_edition.slug, changed_edition.title = 'forza-horizon-5', 'Yöneticinin başka sürümü'
        db.commit()
    for _ in range(2):
        with engine.begin() as connection:
            config.attributes['connection'] = connection
            command.upgrade(config, 'head')
        cyberpunk = client.get('/api/games/cyberpunk-2077').json()['platforms']
        assert {
            'PlayStation 4',
            'PlayStation 5',
            'Xbox One',
            'Xbox Series X|S',
            'Nintendo Switch 2',
            'Özel yönetici platformu',
        } <= set(cyberpunk)
        assert len(cyberpunk) == len(set(cyberpunk))
        spider = client.get('/api/games/marvels-spider-man-remastered').json()['platforms']
        assert 'PlayStation 5' in spider and 'PlayStation 4' not in spider
        assert 'PlayStation 5' not in client.get('/api/games/forza-horizon-5').json()['platforms']
        options = client.get('/api/catalog/options').json()['platforms']
        assert 'Nintendo Switch 2' in options
        filtered = client.get('/api/games', params={'platform': 'Nintendo Switch 2'}).json()
        assert [row['slug'] for row in filtered['items']] == ['cyberpunk-2077']
        if _ == 0:
            with engine.begin() as connection:
                config.attributes['connection'] = connection
                command.downgrade(config, '0013_community_feedback')
