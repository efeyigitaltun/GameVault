"""Public discussions; each player can change only their own replies."""

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import ConfigDict, Field
from sqlalchemy import func, select

from app.auth import AuthSession, current_session, throttle
from app.auth_models import Profile
from app.avatar_options import avatar_info
from app.models import Game
from app.personal import Database, Writer, no_cache
from app.personal_models import LibraryEntry, Review, ReviewReply
from app.schemas import ApiModel, PublicAvatar

router = APIRouter(tags=['Review replies'], dependencies=[Depends(no_cache)])


class ReplyInput(ApiModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)
    text: str = Field(min_length=1, max_length=2000)
    is_spoiler: bool = False


class ReplyView(ApiModel):
    id: int
    author: str
    author_display_name: str
    text: str
    is_spoiler: bool
    updated_at: datetime
    author_avatar: PublicAvatar | None = None


class ReplyList(ApiModel):
    items: list[ReplyView]
    total: int
    limit: int
    offset: int


def find_review(db, review_id):
    row = db.execute(
        select(Review, Game).join(Game).where(Review.id == review_id, Review.text != '')
    ).one_or_none()
    if row is None:
        raise HTTPException(404, 'İnceleme bulunamadı.')
    return row


def check_writable(game):
    if game.is_archived:
        raise HTTPException(409, 'Arşivlenmiş oyunun incelemesine yanıt yazılamaz.')


def reply_view(db, reply, profile=None):
    profile = profile or db.get(Profile, reply.user_id)
    return {
        'id': reply.id,
        'author': profile.username,
        'author_display_name': profile.display_name,
        'author_avatar': avatar_info(profile, profile.username) if profile.is_public else None,
        'text': reply.text,
        'is_spoiler': reply.is_spoiler,
        'updated_at': reply.updated_at,
    }


@router.get('/api/games/{slug}/reviews/{review_id}/replies', response_model=ReplyList)
def list_replies(
    slug: str,
    review_id: int,
    db: Database,
    owner: Annotated[AuthSession | None, Depends(current_session)],
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    review, game = find_review(db, review_id)
    if game.slug != slug:
        raise HTTPException(404, 'İnceleme bulunamadı.')
    if game.is_archived and not (
        owner
        and (
            db.scalar(
                select(Review.id).where(Review.game_id == game.id, Review.user_id == owner.user_id)
            )
            or db.scalar(
                select(LibraryEntry.id).where(
                    LibraryEntry.game_id == game.id, LibraryEntry.user_id == owner.user_id
                )
            )
        )
    ):
        raise HTTPException(404, 'İnceleme bulunamadı.')
    total = db.scalar(
        select(func.count()).select_from(ReviewReply).where(ReviewReply.review_id == review.id)
    )
    rows = db.execute(
        select(ReviewReply, Profile)
        .join(Profile, Profile.user_id == ReviewReply.user_id)
        .where(ReviewReply.review_id == review.id)
        .order_by(ReviewReply.id)
        .limit(limit)
        .offset(offset)
    ).all()
    return {
        'items': [
            {
                'id': r.id,
                'author': profile.username,
                'author_display_name': profile.display_name,
                'author_avatar': avatar_info(profile, profile.username)
                if profile.is_public
                else None,
                'text': r.text,
                'is_spoiler': r.is_spoiler,
                'updated_at': r.updated_at,
            }
            for r, profile in rows
        ],
        'total': total,
        'limit': limit,
        'offset': offset,
    }


@router.post('/api/me/reviews/{review_id}/replies', response_model=ReplyView, status_code=201)
def create_reply(review_id: int, data: ReplyInput, db: Database, owner: Writer):
    _, game = find_review(db, review_id)
    check_writable(game)
    throttle(db, f'review-reply:{owner.user_id}', 30)
    # Recheck after the throttle transaction in case the review was removed concurrently.
    review, game = find_review(db, review_id)
    check_writable(game)
    reply = ReviewReply(
        review_id=review.id, user_id=owner.user_id, text=data.text, is_spoiler=data.is_spoiler
    )
    db.add(reply)
    db.commit()
    db.refresh(reply)
    return reply_view(db, reply)


def owned_reply(db, reply_id, owner):
    reply = db.scalar(
        select(ReviewReply).where(ReviewReply.id == reply_id, ReviewReply.user_id == owner.user_id)
    )
    if reply is None:
        raise HTTPException(404, 'Yanıt bulunamadı.')
    return reply


@router.put('/api/me/replies/{reply_id}', response_model=ReplyView)
def edit_reply(reply_id: int, data: ReplyInput, db: Database, owner: Writer):
    reply = owned_reply(db, reply_id, owner)
    _, game = find_review(db, reply.review_id)
    check_writable(game)
    reply.text, reply.is_spoiler, reply.updated_at = data.text, data.is_spoiler, func.now()
    db.commit()
    db.refresh(reply)
    return reply_view(db, reply)


@router.delete('/api/me/replies/{reply_id}', status_code=204)
def delete_reply(reply_id: int, db: Database, owner: Writer):
    reply = owned_reply(db, reply_id, owner)
    db.delete(reply)
    db.commit()
    return Response(status_code=204, headers={'Cache-Control': 'no-store'})
