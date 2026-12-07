"""Independent, administrator-managed backdrop artwork."""

import sqlalchemy as sa
from alembic import op

revision = '0017_game_backdrops'
down_revision = '0016_story_times'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        'games', sa.Column('backdrop_mode', sa.String(12), nullable=False, server_default='auto')
    )
    op.add_column('games', sa.Column('backdrop_version', sa.String(64), nullable=True))
    op.add_column('games', sa.Column('backdrop_image', sa.LargeBinary(), nullable=True))
    op.create_check_constraint(
        'ck_games_backdrop_mode', 'games', "backdrop_mode IN ('auto', 'upload', 'none')"
    )
    op.create_check_constraint(
        'ck_games_backdrop_data',
        'games',
        "(backdrop_mode <> 'upload' AND backdrop_version IS NULL AND backdrop_image IS NULL) OR (backdrop_mode IN ('upload', 'none') AND backdrop_version IS NOT NULL AND backdrop_image IS NOT NULL)",
    )


def downgrade():
    if op.get_bind().scalar(sa.text('SELECT count(*) FROM games WHERE backdrop_image IS NOT NULL')):
        raise RuntimeError('Export custom game backdrops before downgrading.')
    op.drop_constraint('ck_games_backdrop_data', 'games', type_='check')
    op.drop_constraint('ck_games_backdrop_mode', 'games', type_='check')
    op.drop_column('games', 'backdrop_image')
    op.drop_column('games', 'backdrop_version')
    op.drop_column('games', 'backdrop_mode')
