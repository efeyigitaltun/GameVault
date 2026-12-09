"""List comment discussions keep the parent list's privacy rules."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, select

from app.auth import throttle
from app.auth_models import Profile
from app.community import CommentInput
from app.game_list_models import PlayerListComment, PlayerListCommentReply
from app.game_lists import Viewer, find_list
from app.personal import Database, Writer, no_cache
from app.review_replies import ReplyList, ReplyView, reply_view

router = APIRouter(tags=['List replies'], dependencies=[Depends(no_cache)])


def parent_comment(db, comment_id, viewer, *, lock=False):
    comment = db.get(PlayerListComment, comment_id)
    if comment is None:
        raise HTTPException(404, 'Yorum bulunamadı.')
    find_list(db, comment.list_id, viewer, lock=lock)
    if lock:
        comment = db.scalar(
            select(PlayerListComment).where(PlayerListComment.id == comment_id).with_for_update()
        )
        if comment is None:
            raise HTTPException(404, 'Yorum bulunamadı.')
    return comment


@router.get('/api/lists/{list_id}/comments/{comment_id}/replies', response_model=ReplyList)
def list_replies(
    list_id: int,
    comment_id: int,
    db: Database,
    viewer: Viewer,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    comment = parent_comment(db, comment_id, viewer)
    if comment.list_id != list_id:
        raise HTTPException(404, 'Yorum bulunamadı.')
    rows = db.scalars(
        select(PlayerListCommentReply)
        .where(PlayerListCommentReply.comment_id == comment_id)
        .order_by(PlayerListCommentReply.id)
        .limit(limit)
        .offset(offset)
    ).all()
    profiles = {
        p.user_id: p
        for p in db.scalars(select(Profile).where(Profile.user_id.in_([r.user_id for r in rows])))
    }
    # Profiles are already in the identity map, including private avatar fallbacks.
    return {
        'items': [reply_view(db, row, profiles[row.user_id]) for row in rows],
        'total': db.scalar(
            select(func.count())
            .select_from(PlayerListCommentReply)
            .where(PlayerListCommentReply.comment_id == comment_id)
        ),
        'limit': limit,
        'offset': offset,
    }


@router.post(
    '/api/me/list-comments/{comment_id}/replies', response_model=ReplyView, status_code=201
)
def add_reply(comment_id: int, data: CommentInput, db: Database, owner: Writer):
    throttle(db, f'list-reply:{owner.user_id}', 30)
    parent_comment(db, comment_id, owner, lock=True)
    row = PlayerListCommentReply(
        comment_id=comment_id, user_id=owner.user_id, text=data.text, is_spoiler=data.is_spoiler
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return reply_view(db, row)


def own_reply(db, reply_id, owner):
    row = db.get(PlayerListCommentReply, reply_id)
    if row is None or row.user_id != owner.user_id:
        raise HTTPException(404, 'Yanıt bulunamadı.')
    parent_comment(db, row.comment_id, owner, lock=True)
    return row


@router.put('/api/me/list-replies/{reply_id}', response_model=ReplyView)
def edit_reply(reply_id: int, data: CommentInput, db: Database, owner: Writer):
    throttle(db, f'list-reply:{owner.user_id}', 30)
    row = own_reply(db, reply_id, owner)
    row.text, row.is_spoiler, row.updated_at = data.text, data.is_spoiler, datetime.now(UTC)
    db.commit()
    return reply_view(db, row)


@router.delete('/api/me/list-replies/{reply_id}', status_code=204)
def delete_reply(reply_id: int, db: Database, owner: Writer):
    row = db.get(PlayerListCommentReply, reply_id)
    if row is None or row.user_id != owner.user_id:
        raise HTTPException(404, 'Yanıt bulunamadı.')
    db.delete(row)
    db.commit()
    return Response(status_code=204)
