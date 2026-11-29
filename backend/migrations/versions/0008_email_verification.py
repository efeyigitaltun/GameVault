"""Email ownership tokens are separate from password recovery tokens."""
from alembic import op
import sqlalchemy as sa

revision = '0008_email_verification'
down_revision = '0007_password_reset'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('email_verification_tokens',
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('token_hash', sa.String(64), nullable=False, unique=True),
        sa.Column('email', sa.String(254), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False))
    op.create_index('ix_email_verification_tokens_expires_at', 'email_verification_tokens', ['expires_at'])


def downgrade():
    op.drop_table('email_verification_tokens')
