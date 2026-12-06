"""Explicit campaign completion support, without rewriting player history."""

import json
from pathlib import Path

import sqlalchemy as sa
from alembic import op

revision = '0015_completion_support'
down_revision = '0014_console_platforms'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        'games',
        sa.Column('supports_completion', sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    rows = json.loads(
        (Path(__file__).resolve().parents[1] / 'data/0015_completion_support.json').read_text(
            encoding='utf-8'
        )
    )
    for row in rows:
        if row['supportsCompletion']:
            op.get_bind().execute(
                sa.text(
                    'UPDATE games SET supports_completion=true WHERE slug=:slug AND title=:title'
                ),
                row,
            )


def downgrade():
    op.drop_column('games', 'supports_completion')
