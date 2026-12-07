"""Sourced main campaign estimates; player records are left untouched."""

import json
from pathlib import Path

import sqlalchemy as sa
from alembic import op

revision = '0016_story_times'
down_revision = '0015_completion_support'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('games', sa.Column('main_story_hours', sa.Float(), nullable=True))
    op.add_column('games', sa.Column('story_time_source', sa.String(1000), nullable=True))
    op.create_check_constraint(
        'ck_games_story_time',
        'games',
        '(main_story_hours IS NULL AND story_time_source IS NULL) OR (main_story_hours IS NOT NULL AND main_story_hours BETWEEN 0.5 AND 10000 AND story_time_source IS NOT NULL)',
    )
    rows = json.loads(
        (Path(__file__).resolve().parents[1] / 'data/0016_story_times.json').read_text(
            encoding='utf-8'
        )
    )
    for row in rows:
        op.get_bind().execute(
            sa.text(
                'UPDATE games SET main_story_hours=:hours, story_time_source=:source WHERE slug=:slug AND title=:title AND supports_completion=true AND main_story_hours IS NULL AND story_time_source IS NULL'
            ),
            row,
        )


def downgrade():
    op.drop_constraint('ck_games_story_time', 'games', type_='check')
    op.drop_column('games', 'story_time_source')
    op.drop_column('games', 'main_story_hours')
