"""Single-use, expiring password reset tokens. Existing account data is preserved."""
from alembic import op
import sqlalchemy as sa

revision = '0007_password_reset'
down_revision = '0006_profile_privacy'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('password_reset_tokens',
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('token_hash', sa.String(64), nullable=False, unique=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False))
    op.create_index('ix_password_reset_tokens_expires_at', 'password_reset_tokens', ['expires_at'])


def downgrade():
    op.drop_table('password_reset_tokens')
