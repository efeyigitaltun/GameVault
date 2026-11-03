"""Saved preset avatars and normalized private profile photos."""
from alembic import op
import sqlalchemy as sa

revision = '0005_avatars'
down_revision = '0004_character_ai'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('profiles', sa.Column('avatar_key', sa.String(24), nullable=True))
    op.add_column('profiles', sa.Column('avatar_version', sa.String(64), nullable=True))
    op.add_column('profiles', sa.Column('avatar_image', sa.LargeBinary(), nullable=True))


def downgrade():
    op.drop_column('profiles', 'avatar_image')
    op.drop_column('profiles', 'avatar_version')
    op.drop_column('profiles', 'avatar_key')
