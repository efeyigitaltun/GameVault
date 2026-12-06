"""Ordered player lists and one rating per reader."""

import sqlalchemy as sa
from alembic import op

revision = '0012_player_lists'
down_revision = '0011_review_discussions'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'player_lists',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column(
            'user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False
        ),
        sa.Column('title', sa.String(100), nullable=False),
        sa.Column('description', sa.Text(), nullable=False, server_default=''),
        sa.Column('is_public', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            'created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            'updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.CheckConstraint('char_length(btrim(title)) BETWEEN 1 AND 100', name='ck_list_title'),
        sa.CheckConstraint('char_length(description) <= 1000', name='ck_list_description'),
    )
    op.create_index('ix_player_lists_user_id', 'player_lists', ['user_id'])
    op.create_table(
        'player_list_games',
        sa.Column(
            'list_id',
            sa.Integer(),
            sa.ForeignKey('player_lists.id', ondelete='CASCADE'),
            primary_key=True,
        ),
        sa.Column(
            'game_id', sa.Integer(), sa.ForeignKey('games.id', ondelete='CASCADE'), primary_key=True
        ),
        sa.Column('position', sa.Integer(), nullable=False),
        sa.UniqueConstraint('list_id', 'position', name='uq_list_position'),
        sa.CheckConstraint('position BETWEEN 0 AND 99', name='ck_list_position'),
    )
    op.create_table(
        'player_list_ratings',
        sa.Column(
            'list_id',
            sa.Integer(),
            sa.ForeignKey('player_lists.id', ondelete='CASCADE'),
            primary_key=True,
        ),
        sa.Column(
            'user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True
        ),
        sa.Column('rating', sa.Numeric(2, 1), nullable=False),
        sa.CheckConstraint('rating BETWEEN 0.5 AND 5', name='ck_list_rating'),
        sa.CheckConstraint('mod(rating * 2, 1) = 0', name='ck_list_rating_step'),
    )


def downgrade():
    if op.get_bind().scalar(sa.text('SELECT EXISTS (SELECT 1 FROM player_lists)')):
        raise RuntimeError('Export player lists before downgrading; this would delete them.')
    op.drop_table('player_list_ratings')
    op.drop_table('player_list_games')
    op.drop_table('player_lists')
