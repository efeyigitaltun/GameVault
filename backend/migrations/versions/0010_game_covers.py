"""Normalized uploaded game cover, loaded separately from catalog metadata."""
from alembic import op
import sqlalchemy as sa

revision = '0010_game_covers'
down_revision = '0009_google_login'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('games', sa.Column('cover_version', sa.String(64)))
    op.add_column('games', sa.Column('cover_image', sa.LargeBinary()))


def downgrade():
    op.drop_column('games', 'cover_image')
    op.drop_column('games', 'cover_version')
