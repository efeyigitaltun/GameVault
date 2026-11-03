"""Keep the latest private Gemini interpretation without resending unchanged data."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '0004_character_ai'
down_revision = '0003_library_reviews'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('character_ai_results',
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('input_hash', sa.String(64), nullable=False),
        sa.Column('model', sa.String(100), nullable=False),
        sa.Column('report', postgresql.JSONB(), nullable=False),
        sa.Column('generated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )


def downgrade():
    op.drop_table('character_ai_results')
