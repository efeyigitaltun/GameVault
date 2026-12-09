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


class PlayerList(Base):
    __tablename__ = 'player_lists'
    __table_args__ = (
        CheckConstraint('char_length(btrim(title)) BETWEEN 1 AND 100', name='ck_list_title'),
        CheckConstraint('char_length(description) <= 1000', name='ck_list_description'),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), index=True)
    title: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text, default='', server_default='')
    is_public: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PlayerListGame(Base):
    __tablename__ = 'player_list_games'
    __table_args__ = (
        UniqueConstraint('list_id', 'position', name='uq_list_position'),
        CheckConstraint('position BETWEEN 0 AND 99', name='ck_list_position'),
    )
    list_id: Mapped[int] = mapped_column(
        ForeignKey('player_lists.id', ondelete='CASCADE'), primary_key=True
    )
    game_id: Mapped[int] = mapped_column(
        ForeignKey('games.id', ondelete='CASCADE'), primary_key=True
    )
    position: Mapped[int]


class PlayerListRating(Base):
    __tablename__ = 'player_list_ratings'
    __table_args__ = (
        CheckConstraint('rating BETWEEN 0.5 AND 5', name='ck_list_rating'),
        CheckConstraint('mod(rating * 2, 1) = 0', name='ck_list_rating_step'),
    )
    list_id: Mapped[int] = mapped_column(
        ForeignKey('player_lists.id', ondelete='CASCADE'), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), primary_key=True
    )
    rating: Mapped[float] = mapped_column(Numeric(2, 1, asdecimal=False))


class PlayerListComment(Base):
    __tablename__ = 'player_list_comments'
    __table_args__ = (
        CheckConstraint('char_length(btrim(text)) BETWEEN 1 AND 2000', name='ck_list_comment_text'),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    list_id: Mapped[int] = mapped_column(
        ForeignKey('player_lists.id', ondelete='CASCADE'), index=True
    )
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), index=True)
    text: Mapped[str] = mapped_column(Text)
    is_spoiler: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PlayerListCommentReply(Base):
    __tablename__ = 'player_list_comment_replies'
    __table_args__ = (
        CheckConstraint('char_length(btrim(text)) BETWEEN 1 AND 2000', name='ck_list_reply_text'),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    comment_id: Mapped[int] = mapped_column(
        ForeignKey('player_list_comments.id', ondelete='CASCADE'), index=True
    )
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), index=True)
    text: Mapped[str] = mapped_column(Text)
    is_spoiler: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
