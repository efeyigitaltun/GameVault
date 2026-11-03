"""Explicit opt-in for new public profile and library views."""
from alembic import op
import sqlalchemy as sa

revision = '0006_profile_privacy'
down_revision = '0005_avatars'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('profiles', sa.Column('library_is_public', sa.Boolean(), nullable=False, server_default=sa.false()))
    # is_public was previously unused: do not expose existing profiles when public routes launch.
    op.execute('UPDATE profiles SET is_public = false')
    op.alter_column('profiles', 'is_public', existing_type=sa.Boolean(), server_default=sa.false())
    op.create_check_constraint('ck_profile_library_visibility', 'profiles', 'NOT library_is_public OR is_public')


def downgrade():
    op.drop_constraint('ck_profile_library_visibility', 'profiles', type_='check')
    op.drop_column('profiles', 'library_is_public')
    op.alter_column('profiles', 'is_public', existing_type=sa.Boolean(), server_default=sa.true())
