"""Authenticated likes and list discussions with the same visibility as their parent."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import ConfigDict, Field
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert

from app.auth import throttle
from app.auth_models import Profile
from app.avatar_options import avatar_info
from app.game_list_models import PlayerList, PlayerListComment, PlayerListCommentReply
from app.game_lists import Viewer, find_list
from app.models import Game
from app.personal import Database, Owner, Writer, no_cache
from app.personal_models import Review, ReviewLike
from app.review_replies import check_writable, find_review
from app.schemas import ApiModel, PublicAvatar

router = APIRouter(tags=['Community feedback'], dependencies=[Depends(no_cache)])


class LikeView(ApiModel):
    liked: bool
    like_count: int


@router.get('/api/me/review-likes')
def my_likes(db: Database, owner: Owner, game: Annotated[str, Query(max_length=120)]):
    ids = db.scalars(
        select(ReviewLike.review_id)
        .join(Review)
        .join(Game)
        .where(ReviewLike.user_id == owner.user_id, Game.slug == game, Review.text != '')
    ).all()
    return {'reviewIds': list(ids)}


def change_like(review_id, db, owner, liked):
    throttle(db, f'review-like:{owner.user_id}', 100)
    review, game = find_review(db, review_id)
    if liked:
        check_writable(game)
    if db.scalar(select(Review).where(Review.id == review.id).with_for_update()) is None:
        raise HTTPException(404, 'İnceleme bulunamadı.')
    if liked:
        db.execute(
            insert(ReviewLike)
            .values(review_id=review_id, user_id=owner.user_id)
            .on_conflict_do_nothing()
        )
    else:
        db.execute(
            delete(ReviewLike).where(
                ReviewLike.review_id == review_id, ReviewLike.user_id == owner.user_id
            )
        )
    db.flush()
    count = db.scalar(
        select(func.count()).select_from(ReviewLike).where(ReviewLike.review_id == review_id)
    )
    db.commit()
    return {'liked': liked, 'like_count': count}


@router.put('/api/me/reviews/{review_id}/like', response_model=LikeView)
def like_review(review_id: int, db: Database, owner: Writer):
    return change_like(review_id, db, owner, True)


@router.delete('/api/me/reviews/{review_id}/like', response_model=LikeView)
def unlike_review(review_id: int, db: Database, owner: Writer):
    return change_like(review_id, db, owner, False)


class CommentInput(ApiModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)
    text: str = Field(min_length=1, max_length=2000)
    is_spoiler: bool = False


class CommentView(ApiModel):
    id: int
    author: str
    author_display_name: str
    reply_count: int = 0
    author_avatar: PublicAvatar | None = None
    text: str
    is_spoiler: bool
    updated_at: datetime


class CommentPage(ApiModel):
    items: list[CommentView]
    total: int
    limit: int
    offset: int


def comment_view(db, row, profile=None, reply_count=None):
    profile = profile or db.get(Profile, row.user_id)
    return {
        'id': row.id,
        'reply_count': reply_count
        if reply_count is not None
        else db.scalar(
            select(func.count())
            .select_from(PlayerListCommentReply)
            .where(PlayerListCommentReply.comment_id == row.id)
        ),
        'author': profile.username,
        'author_display_name': profile.display_name,
        'author_avatar': avatar_info(profile, profile.username) if profile.is_public else None,
        'text': row.text,
        'is_spoiler': row.is_spoiler,
        'updated_at': row.updated_at,
    }


@router.get('/api/lists/{list_id}/comments', response_model=CommentPage)
def comments(
    list_id: int,
    db: Database,
    viewer: Viewer,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    find_list(db, list_id, viewer)
    rows = db.scalars(
        select(PlayerListComment)
        .where(PlayerListComment.list_id == list_id)
        .order_by(PlayerListComment.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    # Profiles are read in one batch, including for private-profile avatar fallbacks.
    profiles = {
        profile.user_id: profile
        for profile in db.scalars(
            select(Profile).where(Profile.user_id.in_([r.user_id for r in rows]))
        ).all()
    }
    counts = dict(
        db.execute(
            select(PlayerListCommentReply.comment_id, func.count())
            .where(PlayerListCommentReply.comment_id.in_([row.id for row in rows]))
            .group_by(PlayerListCommentReply.comment_id)
        ).all()
    )
    return {
        'items': [
            comment_view(db, row, profiles[row.user_id], counts.get(row.id, 0)) for row in rows
        ],
        'total': db.scalar(
            select(func.count())
            .select_from(PlayerListComment)
            .where(PlayerListComment.list_id == list_id)
        ),
        'limit': limit,
        'offset': offset,
    }


@router.post('/api/me/lists/{list_id}/comments', response_model=CommentView, status_code=201)
def add_comment(list_id: int, data: CommentInput, db: Database, owner: Writer):
    throttle(db, f'list-comment:{owner.user_id}', 30)
    find_list(db, list_id, owner, lock=True)
    row = PlayerListComment(
        list_id=list_id, user_id=owner.user_id, text=data.text, is_spoiler=data.is_spoiler
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return comment_view(db, row)


def owned_comment(db, comment_id, owner):
    row = db.scalar(select(PlayerListComment).where(PlayerListComment.id == comment_id))
    if row is None or row.user_id != owner.user_id:
        raise HTTPException(404, 'Yorum bulunamadı.')
    return row


@router.put('/api/me/list-comments/{comment_id}', response_model=CommentView)
def edit_comment(comment_id: int, data: CommentInput, db: Database, owner: Writer):
    throttle(db, f'list-comment:{owner.user_id}', 30)
    row = owned_comment(db, comment_id, owner)
    find_list(db, row.list_id, owner, lock=True)
    row.text, row.is_spoiler = data.text, data.is_spoiler
    row.updated_at = datetime.now(UTC)
    db.commit()
    return comment_view(db, row)


@router.delete('/api/me/list-comments/{comment_id}', status_code=204)
def delete_comment(comment_id: int, db: Database, owner: Writer):
    row = db.scalar(select(PlayerListComment).where(PlayerListComment.id == comment_id))
    if row is None:
        raise HTTPException(404, 'Yorum bulunamadı.')
    parent = db.get(PlayerList, row.list_id)
    if row.user_id != owner.user_id and parent.user_id != owner.user_id:
        raise HTTPException(404, 'Yorum bulunamadı.')
    db.delete(row)
    db.commit()
    return Response(status_code=204)
