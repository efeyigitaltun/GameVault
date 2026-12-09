"""Replies follow the visibility and lifetime of their list comment."""

import sqlalchemy as sa
from alembic import op

revision = '0019_list_comment_replies'
down_revision = '0018_missing_story_times'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'player_list_comment_replies',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column(
            'comment_id',
            sa.Integer(),
            sa.ForeignKey('player_list_comments.id', ondelete='CASCADE'),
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
            'char_length(btrim(text)) BETWEEN 1 AND 2000', name='ck_list_reply_text'
        ),
    )
    op.create_index(
        'ix_player_list_comment_replies_comment_id', 'player_list_comment_replies', ['comment_id']
    )
    op.create_index(
        'ix_player_list_comment_replies_user_id', 'player_list_comment_replies', ['user_id']
    )


def downgrade():
    if op.get_bind().scalar(sa.text('SELECT EXISTS (SELECT 1 FROM player_list_comment_replies)')):
        raise RuntimeError('Export list comment replies before downgrading.')
    op.drop_table('player_list_comment_replies')
