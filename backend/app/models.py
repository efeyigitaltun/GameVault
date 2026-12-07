from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Float,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    String,
    Table,
    Text,
    false,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from app.database import Base
from app.search import search_key

game_genres = Table(
    'game_genres',
    Base.metadata,
    Column('game_id', ForeignKey('games.id', ondelete='CASCADE'), primary_key=True),
    Column('genre_id', ForeignKey('genres.id', ondelete='CASCADE'), primary_key=True),
)
game_platforms = Table(
    'game_platforms',
    Base.metadata,
    Column('game_id', ForeignKey('games.id', ondelete='CASCADE'), primary_key=True),
    Column('platform_id', ForeignKey('platforms.id', ondelete='CASCADE'), primary_key=True),
)
game_tags = Table(
    'game_tags',
    Base.metadata,
    Column('game_id', ForeignKey('games.id', ondelete='CASCADE'), primary_key=True),
    Column('tag_id', ForeignKey('tags.id', ondelete='CASCADE'), primary_key=True),
)


class Genre(Base):
    __tablename__ = 'genres'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(64), unique=True)


class Platform(Base):
    __tablename__ = 'platforms'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(64), unique=True)


class Tag(Base):
    __tablename__ = 'tags'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(64), unique=True)


class Game(Base):
    __tablename__ = 'games'
    __table_args__ = (
        CheckConstraint('rating >= 0 AND rating <= 5', name='ck_games_rating'),
        CheckConstraint('popularity >= 0', name='ck_games_popularity'),
        CheckConstraint(
            "backdrop_mode IN ('auto', 'upload', 'none')", name='ck_games_backdrop_mode'
        ),
        CheckConstraint(
            "(backdrop_mode <> 'upload' AND backdrop_version IS NULL AND backdrop_image IS NULL) OR (backdrop_mode IN ('upload', 'none') AND backdrop_version IS NOT NULL AND backdrop_image IS NOT NULL)",
            name='ck_games_backdrop_data',
        ),
        CheckConstraint(
            '(main_story_hours IS NULL AND story_time_source IS NULL) OR (main_story_hours IS NOT NULL AND main_story_hours BETWEEN 0.5 AND 10000 AND story_time_source IS NOT NULL)',
            name='ck_games_story_time',
        ),
        CheckConstraint("slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'", name='ck_games_slug'),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    title: Mapped[str] = mapped_column(String(200))
    search_title: Mapped[str] = mapped_column(String(240), index=True)
    theme: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text)
    about: Mapped[str] = mapped_column(Text)
    rating: Mapped[float] = mapped_column(Float)
    popularity: Mapped[int] = mapped_column(Integer)
    artwork: Mapped[dict] = mapped_column(JSONB)
    cover_version: Mapped[str | None] = mapped_column(String(64))
    cover_image: Mapped[bytes | None] = mapped_column(LargeBinary, deferred=True)
    languages: Mapped[list[str]] = mapped_column(JSONB)
    mode: Mapped[str] = mapped_column(String(64))
    supports_completion: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false()
    )
    main_story_hours: Mapped[float | None] = mapped_column(Float)
    story_time_source: Mapped[str | None] = mapped_column(String(1000))
    backdrop_mode: Mapped[str] = mapped_column(String(12), default='auto', server_default='auto')
    backdrop_version: Mapped[str | None] = mapped_column(String(64))
    backdrop_image: Mapped[bytes | None] = mapped_column(LargeBinary, deferred=True)
    # Örnek incelemeler gerçek kullanıcı incelemelerinden ayrı tutulur.
    review_previews: Mapped[list[dict]] = mapped_column(JSONB)
    feature_text: Mapped[str | None] = mapped_column(Text)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, server_default='true')

    genres: Mapped[list[Genre]] = relationship(
        secondary=game_genres, lazy='selectin', order_by=Genre.id
    )
    platforms: Mapped[list[Platform]] = relationship(
        secondary=game_platforms, lazy='selectin', order_by=Platform.id
    )
    tags: Mapped[list[Tag]] = relationship(secondary=game_tags, lazy='selectin', order_by=Tag.id)

    @validates('title')
    def update_search_title(self, _key: str, value: str) -> str:
        self.search_title = search_key(value)
        return value


Index(
    'uq_games_featured', Game.is_featured, unique=True, postgresql_where=Game.is_featured.is_(True)
)
