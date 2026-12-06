from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    false,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class LibraryEntry(Base):
    __tablename__ = 'user_library'
    __table_args__ = (
        UniqueConstraint('user_id', 'game_id', name='uq_library_user_game'),
        CheckConstraint(
            "status IN ('want_to_play','playing','completed','paused','dropped')",
            name='ck_library_status',
        ),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), index=True)
    game_id: Mapped[int] = mapped_column(ForeignKey('games.id', ondelete='RESTRICT'), index=True)
    status: Mapped[str] = mapped_column(String(24))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Review(Base):
    __tablename__ = 'reviews'
    __table_args__ = (
        UniqueConstraint('user_id', 'game_id', name='uq_reviews_user_game'),
        CheckConstraint('rating >= 0.5 AND rating <= 5', name='ck_reviews_rating'),
        CheckConstraint('mod(rating * 2, 1) = 0', name='ck_reviews_rating_step'),
        CheckConstraint('char_length(text) <= 5000', name='ck_reviews_text_length'),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), index=True)
    game_id: Mapped[int] = mapped_column(ForeignKey('games.id', ondelete='RESTRICT'), index=True)
    rating: Mapped[float] = mapped_column(Numeric(2, 1, asdecimal=False))
    text: Mapped[str] = mapped_column(Text, default='', server_default='')
    is_spoiler: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ReviewReply(Base):
    __tablename__ = 'review_replies'
    __table_args__ = (
        CheckConstraint('char_length(btrim(text)) BETWEEN 1 AND 2000', name='ck_reply_text_length'),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    review_id: Mapped[int] = mapped_column(ForeignKey('reviews.id', ondelete='CASCADE'), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), index=True)
    text: Mapped[str] = mapped_column(Text)
    is_spoiler: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ReviewLike(Base):
    __tablename__ = 'review_likes'
    review_id: Mapped[int] = mapped_column(
        ForeignKey('reviews.id', ondelete='CASCADE'), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), primary_key=True
    )
