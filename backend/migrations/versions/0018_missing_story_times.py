"""Fill remaining researched campaign estimates without replacing admin values."""

import json
from pathlib import Path

import sqlalchemy as sa
from alembic import op

revision = '0018_missing_story_times'
down_revision = '0017_game_backdrops'
branch_labels = None
depends_on = None


def upgrade():
    rows = json.loads(
        (Path(__file__).resolve().parents[1] / 'data/0018_missing_story_times.json').read_text(
            encoding='utf-8'
        )
    )
    for row in rows:
        op.get_bind().execute(
            sa.text(
                'UPDATE games SET main_story_hours=:hours, story_time_source=:source '
                'WHERE slug=:slug AND title=:title AND supports_completion=true '
                'AND main_story_hours IS NULL AND story_time_source IS NULL'
            ),
            row,
        )


def downgrade():
    # This is a metadata backfill, not a schema change. Keep researched/admin data.
    pass
