"""Initial PostgreSQL game catalog."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0001_catalog"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    for name in ("genres", "platforms", "tags"):
        op.create_table(
            name,
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(64), nullable=False, unique=True),
        )
    op.create_table(
        "games",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(120), nullable=False, unique=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("search_title", sa.String(240), nullable=False),
        sa.Column("theme", sa.String(100), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("about", sa.Text(), nullable=False),
        sa.Column("rating", sa.Float(), nullable=False),
        sa.Column("popularity", sa.Integer(), nullable=False),
        sa.Column("artwork", postgresql.JSONB(), nullable=False),
        sa.Column("languages", postgresql.JSONB(), nullable=False),
        sa.Column("mode", sa.String(64), nullable=False),
        sa.Column("review_previews", postgresql.JSONB(), nullable=False),
        sa.Column("feature_text", sa.Text(), nullable=True),
        sa.Column("is_featured", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("is_archived", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("is_demo", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.CheckConstraint("rating >= 0 AND rating <= 5", name="ck_games_rating"),
        sa.CheckConstraint("popularity >= 0", name="ck_games_popularity"),
        sa.CheckConstraint("slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'", name="ck_games_slug"),
    )
    op.create_index("ix_games_search_title", "games", ["search_title"])
    op.create_index("uq_games_featured", "games", ["is_featured"], unique=True, postgresql_where=sa.text("is_featured IS true"))
    for association, target, column in (
        ("game_genres", "genres", "genre_id"),
        ("game_platforms", "platforms", "platform_id"),
        ("game_tags", "tags", "tag_id"),
    ):
        op.create_table(
            association,
            sa.Column("game_id", sa.Integer(), sa.ForeignKey("games.id", ondelete="CASCADE"), primary_key=True),
            sa.Column(column, sa.Integer(), sa.ForeignKey(f"{target}.id", ondelete="CASCADE"), primary_key=True),
        )


def downgrade():
    for name in ("game_tags", "game_platforms", "game_genres"):
        op.drop_table(name)
    op.drop_table("games")
    for name in ("tags", "platforms", "genres"):
        op.drop_table(name)
