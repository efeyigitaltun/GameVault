import json
from pathlib import Path

from account_helpers import register_and_login
from alembic import command
from app.models import Game
from sqlalchemy import select, text
from sqlalchemy.orm import Session


def test_duration_backfill_preserves_edits_variants_and_player_records(catalog):
    client, engine, config = catalog
    with engine.begin() as db:
        config.attributes['connection'] = db
        command.downgrade(config, '0017_game_backdrops')
    with Session(engine) as db:
        games = list(db.scalars(select(Game).order_by(Game.id)))
        extra = Game(
            slug='additional-test-game',
            title='Additional test game',
            theme='Keşif',
            description='Test game.',
            about='Test game.',
            rating=0,
            popularity=0,
            artwork=games[0].artwork,
            languages=[],
            mode='Tek oyunculu',
            review_previews=[],
        )
        db.add(extra)
        games.append(extra)
        cases = [
            ('marvels-spider-man-remastered', 'Marvel’s Spider-Man Remastered', True, None),
            ('grand-theft-auto-vi', 'Grand Theft Auto VI', True, None),
            ('v-rising', 'V Rising', True, 60),
            ('age-of-empires-2-definitive-edition', 'Custom edition', True, None),
            ('ark-survival-ascended', 'ARK: Survival Ascended', False, None),
        ]
        for game, (slug, title, completion, hours) in zip(games, cases, strict=True):
            game.slug, game.title, game.supports_completion = slug, title, completion
            game.main_story_hours = hours
            game.story_time_source = 'https://example.com/admin-estimate' if hours else None
        db.commit()

    origin = {'Origin': 'http://127.0.0.1:5173'}
    response = register_and_login(
        client,
        json={
            'username': 'DurationTest',
            'email': 'duration@example.com',
            'password': 'Long duration test password!',
        },
        headers=origin,
    )
    assert response.status_code == 200
    headers = {**origin, 'X-CSRF-Token': response.json()['csrfToken']}
    assert (
        client.put(
            '/api/me/library/grand-theft-auto-vi', json={'status': 'completed'}, headers=headers
        ).status_code
        == 200
    )
    assert (
        client.put(
            '/api/me/reviews/grand-theft-auto-vi',
            json={'rating': 4.5, 'text': 'Keep this review.'},
            headers=headers,
        ).status_code
        == 200
    )

    def records():
        with engine.connect() as db:
            return {
                table: db.execute(text(f'SELECT row_to_json(r)::text FROM {table} r ORDER BY id'))
                .scalars()
                .all()
                for table in ('users', 'user_library', 'reviews')
            }

    before = records()
    for _ in range(2):
        with engine.begin() as db:
            config.attributes['connection'] = db
            command.upgrade(config, 'head')
        assert (
            client.get('/api/games/marvels-spider-man-remastered').json()['storyTime']['hours']
            == 17
        )
        assert client.get('/api/games/grand-theft-auto-vi').json()['storyTime']['hours'] == 52
        assert client.get('/api/games/v-rising').json()['storyTime'] == {
            'hours': 60,
            'source': 'https://example.com/admin-estimate',
        }
        assert (
            client.get('/api/games/age-of-empires-2-definitive-edition').json()['storyTime'] is None
        )
        assert client.get('/api/games/ark-survival-ascended').json()['storyTime'] is None
        with engine.begin() as db:
            config.attributes['connection'] = db
            command.downgrade(config, '0017_game_backdrops')
    assert records() == before

    data = json.loads(
        (
            Path(__file__).resolve().parents[1] / 'migrations/data/0018_missing_story_times.json'
        ).read_text(encoding='utf-8')
    )
    assert len(data) == len({row['slug'] for row in data}) == 10
    assert all(row['source'].startswith('https://') and row['hours'] > 0 for row in data)
