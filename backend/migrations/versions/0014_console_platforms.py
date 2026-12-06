"""Enrich the imported Steam catalog with researched native console releases."""

import json
from pathlib import Path

import sqlalchemy as sa
from alembic import op

revision = '0014_console_platforms'
down_revision = '0013_community_feedback'
branch_labels = None
depends_on = None


def upgrade():
    db = op.get_bind()
    data = json.loads(
        (Path(__file__).resolve().parents[1] / 'data/0014_console_platforms.json').read_text(
            encoding='utf-8'
        )
    )
    for entry in data['games']:
        # A reused slug with a different edition must keep its administrator's metadata.
        game_id = db.scalar(
            sa.text('SELECT id FROM games WHERE slug=:slug AND title=:title'),
            {'slug': entry['slug'], 'title': entry['title']},
        )
        if game_id is None:
            continue
        for name in entry['addPlatforms']:
            db.execute(
                sa.text(
                    'INSERT INTO platforms (name) VALUES (:name) ON CONFLICT (name) DO NOTHING'
                ),
                {'name': name},
            )
            db.execute(
                sa.text(
                    'INSERT INTO game_platforms (game_id, platform_id) '
                    'SELECT :game, id FROM platforms WHERE name=:name '
                    'ON CONFLICT DO NOTHING'
                ),
                {'game': game_id, 'name': name},
            )


def downgrade():
    # Facts may have existed before this migration or since been used by an administrator.
    # Keep them when rolling back the application; there is no schema change to undo.
    pass
