"""Browser-bound Google sign-in transactions and explicit account links."""
from alembic import op
import sqlalchemy as sa

revision = '0009_google_login'
down_revision = '0008_email_verification'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('google_identities',
        sa.Column('subject', sa.String(255), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, unique=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))
    op.create_table('google_login_states',
        sa.Column('state_hash', sa.String(64), primary_key=True),
        sa.Column('browser_hash', sa.String(64), nullable=False),
        sa.Column('nonce_hash', sa.String(64), nullable=False),
        sa.Column('code_verifier', sa.String(128), nullable=False),
        sa.Column('next_path', sa.String(128), nullable=False),
        sa.Column('link_user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE')),
        sa.Column('session_hash', sa.String(64)),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False))
    op.create_index('ix_google_login_states_browser_hash', 'google_login_states', ['browser_hash'])
    op.create_index('ix_google_login_states_expires_at', 'google_login_states', ['expires_at'])


def downgrade():
    op.drop_table('google_login_states')
    op.drop_table('google_identities')
