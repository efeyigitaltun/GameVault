"""Half-star ratings and replies, preserving existing ratings and reviews."""

from alembic import op
import sqlalchemy as sa

revision = '0011_review_discussions'
down_revision = '0010_game_covers'
branch_labels = None
depends_on = None


def upgrade():
    op.drop_constraint('ck_reviews_rating', 'reviews', type_='check')
    op.alter_column(
        'reviews',
        'rating',
        type_=sa.Numeric(2, 1),
        existing_type=sa.Integer(),
        postgresql_using='rating::numeric(2,1)',
    )
    op.create_check_constraint('ck_reviews_rating', 'reviews', 'rating >= 0.5 AND rating <= 5')
    op.create_check_constraint('ck_reviews_rating_step', 'reviews', 'mod(rating * 2, 1) = 0')
    op.create_table(
        'review_replies',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column(
            'review_id',
            sa.Integer(),
            sa.ForeignKey('reviews.id', ondelete='CASCADE'),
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
            'char_length(btrim(text)) BETWEEN 1 AND 2000', name='ck_reply_text_length'
        ),
    )
    op.create_index('ix_review_replies_review_id', 'review_replies', ['review_id'])
    op.create_index('ix_review_replies_user_id', 'review_replies', ['user_id'])


def downgrade():
    connection = op.get_bind()
    if connection.scalar(
        sa.text('SELECT EXISTS (SELECT 1 FROM review_replies)')
    ) or connection.scalar(
        sa.text('SELECT EXISTS (SELECT 1 FROM reviews WHERE rating != trunc(rating))')
    ):
        raise RuntimeError('Downgrade would lose replies or half-star ratings; export them first.')
    op.drop_table('review_replies')
    op.drop_constraint('ck_reviews_rating_step', 'reviews', type_='check')
    op.drop_constraint('ck_reviews_rating', 'reviews', type_='check')
    op.alter_column(
        'reviews',
        'rating',
        type_=sa.Integer(),
        existing_type=sa.Numeric(2, 1),
        postgresql_using='rating::integer',
    )
    op.create_check_constraint('ck_reviews_rating', 'reviews', 'rating >= 1 AND rating <= 5')
