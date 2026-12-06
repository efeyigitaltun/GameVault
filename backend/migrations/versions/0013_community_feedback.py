"""One review like per reader, and comments on player lists."""

import sqlalchemy as sa
from alembic import op

revision = '0013_community_feedback'
down_revision = '0012_player_lists'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'review_likes',
        sa.Column(
            'review_id',
            sa.Integer(),
            sa.ForeignKey('reviews.id', ondelete='CASCADE'),
            primary_key=True,
        ),
        sa.Column(
            'user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True
        ),
    )
    op.create_table(
        'player_list_comments',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column(
            'list_id',
            sa.Integer(),
            sa.ForeignKey('player_lists.id', ondelete='CASCADE'),
            nullable=False,
        ),
        sa.Column(
            'user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False
        ),
        sa.Column('text', sa.Text(), nullable=False),
        sa.Column('is_spoiler', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            'created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            'updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.CheckConstraint(
            'char_length(btrim(text)) BETWEEN 1 AND 2000', name='ck_list_comment_text'
        ),
    )
    op.create_index('ix_player_list_comments_list_id', 'player_list_comments', ['list_id'])
    op.create_index('ix_player_list_comments_user_id', 'player_list_comments', ['user_id'])


def downgrade():
    db = op.get_bind()
    if db.scalar(sa.text('SELECT EXISTS (SELECT 1 FROM review_likes)')) or db.scalar(
        sa.text('SELECT EXISTS (SELECT 1 FROM player_list_comments)')
    ):
        raise RuntimeError('Export community feedback before downgrading.')
    op.drop_table('player_list_comments')
    op.drop_table('review_likes')
