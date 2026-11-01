"""User-owned library and one rating/review per game."""
from alembic import op
import sqlalchemy as sa

revision = "0003_library_reviews"
down_revision = "0002_accounts"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("user_library",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("game_id", sa.Integer(), sa.ForeignKey("games.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("user_id", "game_id", name="uq_library_user_game"),
        sa.CheckConstraint("status IN ('want_to_play','playing','completed','paused','dropped')", name="ck_library_status"),
    )
    op.create_table("reviews",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("game_id", sa.Integer(), sa.ForeignKey("games.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("text", sa.Text(), nullable=False, server_default=""),
        sa.Column("is_spoiler", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("user_id", "game_id", name="uq_reviews_user_game"),
        sa.CheckConstraint("rating >= 1 AND rating <= 5", name="ck_reviews_rating"),
        sa.CheckConstraint("char_length(text) <= 5000", name="ck_reviews_text_length"),
    )
    for table in ("user_library", "reviews"):
        for column in ("user_id", "game_id"):
            op.create_index(f"ix_{table}_{column}", table, [column])


def downgrade():
    op.drop_table("reviews")
    op.drop_table("user_library")
