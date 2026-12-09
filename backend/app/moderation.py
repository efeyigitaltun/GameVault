"""Administrator-only moderation. Removing a review's text preserves its rating."""

import logging
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import delete, func, or_, select

from app.admin import Admin, admin_mutation
from app.auth import Database
from app.auth_models import AuthSession, Profile
from app.game_list_models import PlayerList, PlayerListComment, PlayerListCommentReply
from app.models import Game
from app.personal import no_cache
from app.personal_models import Review, ReviewLike, ReviewReply

router = APIRouter(
    prefix='/api/admin/moderation', tags=['Moderation'], dependencies=[Depends(no_cache)]
)
Kind = Literal['reviews', 'review_replies', 'list_comments', 'list_replies']
MODELS = {
    'reviews': Review,
    'review_replies': ReviewReply,
    'list_comments': PlayerListComment,
    'list_replies': PlayerListCommentReply,
}
logger = logging.getLogger(__name__)


@router.get('')
def comments(
    db: Database,
    _admin: Admin,
    kind: Kind = 'reviews',
    q: Annotated[str, Query(max_length=100)] = '',
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0, le=100000)] = 0,
):
    model = MODELS[kind]
    if kind in ('reviews', 'review_replies'):
        query = select(model, Profile, Game.title, Game.slug).join(
            Profile, Profile.user_id == model.user_id
        )
        if kind == 'review_replies':
            query = query.join(Review, Review.id == ReviewReply.review_id)
        query = query.join(Game, Game.id == Review.game_id)
        if kind == 'reviews':
            query = query.where(Review.text != '')
    else:
        query = select(model, Profile, PlayerList.title, PlayerList.id).join(
            Profile, Profile.user_id == model.user_id
        )
        if kind == 'list_replies':
            query = query.join(
                PlayerListComment, PlayerListComment.id == PlayerListCommentReply.comment_id
            )
        query = query.join(PlayerList, PlayerList.id == PlayerListComment.list_id)
    if q.strip():
        query = query.where(
            or_(
                model.text.icontains(q.strip(), autoescape=True),
                Profile.username.icontains(q.strip(), autoescape=True),
                Profile.display_name.icontains(q.strip(), autoescape=True),
            )
        )
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    rows = db.execute(
        query.order_by(model.updated_at.desc(), model.id.desc()).limit(limit).offset(offset)
    ).all()
    return {
        'items': [
            {
                'id': row.id,
                'kind': kind,
                'author': profile.username,
                'authorDisplayName': profile.display_name,
                'text': row.text,
                'isSpoiler': row.is_spoiler,
                'updatedAt': row.updated_at,
                'context': title,
                'path': f'/oyun/{target}#reviews'
                if kind in ('reviews', 'review_replies')
                else f'/liste/{target}',
            }
            for row, profile, title, target in rows
        ],
        'total': total,
        'limit': limit,
        'offset': offset,
    }


@router.delete('/{kind}/{item_id}', status_code=204)
def remove(
    kind: Kind, item_id: int, db: Database, admin: Annotated[AuthSession, Depends(admin_mutation)]
):
    model = MODELS[kind]
    row = db.scalar(select(model).where(model.id == item_id).with_for_update())
    if row is None or (kind == 'reviews' and not row.text):
        raise HTTPException(404, 'İçerik bulunamadı.')
    if kind == 'reviews':
        row.text = ''
        row.is_spoiler = False
        db.execute(delete(ReviewReply).where(ReviewReply.review_id == row.id))
        db.execute(delete(ReviewLike).where(ReviewLike.review_id == row.id))
    else:
        db.delete(row)
    db.commit()
    logger.info('Moderation removal: admin=%s kind=%s id=%s', admin.user_id, kind, item_id)
    return Response(status_code=204)
