from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import ConfigDict, Field, field_validator
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.auth import AuthSession, require_account, require_mutation
from app.catalog import game_data, rating_stats
from app.database import get_session
from app.models import Game
from app.personal_models import LibraryEntry, Review
from app.schemas import ApiModel, GameSummary
from app.search import search_key

Status = Literal['want_to_play', 'playing', 'completed', 'paused', 'dropped']
STATUSES = ('want_to_play', 'playing', 'completed', 'paused', 'dropped')
Database = Annotated[Session, Depends(get_session)]
Owner = Annotated[AuthSession, Depends(require_account)]
Writer = Annotated[AuthSession, Depends(require_mutation)]


def no_cache(response: Response):
    response.headers['Cache-Control'] = 'no-store'


router = APIRouter(prefix='/api/me', tags=['Personal library'], dependencies=[Depends(no_cache)])


class StatusInput(ApiModel):
    model_config = ConfigDict(extra='forbid')
    status: Status


class ReviewInput(ApiModel):
    model_config = ConfigDict(extra='forbid')
    rating: float = Field(ge=0.5, le=5, multiple_of=0.5, strict=True, allow_inf_nan=False)
    text: str = Field(default='', max_length=5000)
    is_spoiler: bool = False

    @field_validator('text')
    @classmethod
    def trim_text(cls, value):
        return value.strip()


class PersonalGame(ApiModel):
    status: Status | None
    review: ReviewInput | None


class LibraryItem(ApiModel):
    game: GameSummary
    status: Status
    my_rating: float | None


class LibraryList(ApiModel):
    items: list[LibraryItem]
    total: int
    counts: dict[str, int]
    limit: int
    offset: int


def find_game(db, slug):
    game = db.scalar(select(Game).where(Game.slug == slug))
    if game is None:
        raise HTTPException(404, 'Oyun bulunamadı.')
    return game


def state(db, user_id, game_id):
    entry = db.scalar(
        select(LibraryEntry).where(LibraryEntry.user_id == user_id, LibraryEntry.game_id == game_id)
    )
    review = db.scalar(select(Review).where(Review.user_id == user_id, Review.game_id == game_id))
    return {
        'status': entry.status if entry else None,
        'review': {'rating': review.rating, 'text': review.text, 'is_spoiler': review.is_spoiler}
        if review
        else None,
    }


@router.get('/games/{slug}', response_model=PersonalGame)
def personal_game(slug: str, db: Database, owner: Owner):
    game = find_game(db, slug)
    result = state(db, owner.user_id, game.id)
    if game.is_archived and result['status'] is None and result['review'] is None:
        raise HTTPException(404, 'Oyun bulunamadı.')
    return result


@router.put('/library/{slug}', response_model=PersonalGame)
def save_game(slug: str, data: StatusInput, db: Database, owner: Writer):
    game = find_game(db, slug)
    if game.is_archived:
        raise HTTPException(409, 'Arşivlenmiş oyuna yeni kayıt yapılamaz.')
    if data.status == 'completed' and not game.supports_completion:
        raise HTTPException(422, 'Bu oyunda bitirilebilir bir hikâye veya kampanya bulunmuyor. Başka bir durum seç.')
    statement = insert(LibraryEntry).values(
        user_id=owner.user_id, game_id=game.id, status=data.status
    )
    db.execute(
        statement.on_conflict_do_update(
            constraint='uq_library_user_game',
            set_={'status': data.status, 'updated_at': func.now()},
        )
    )
    db.commit()
    return state(db, owner.user_id, game.id)


@router.delete('/library/{slug}', status_code=204)
def remove_game(slug: str, db: Database, owner: Writer):
    game = find_game(db, slug)
    db.execute(
        delete(LibraryEntry).where(
            LibraryEntry.user_id == owner.user_id, LibraryEntry.game_id == game.id
        )
    )
    db.commit()
    return Response(status_code=204, headers={'Cache-Control': 'no-store'})


@router.put('/reviews/{slug}', response_model=PersonalGame)
def save_review(slug: str, data: ReviewInput, db: Database, owner: Writer):
    game = find_game(db, slug)
    if game.is_archived:
        raise HTTPException(409, 'Arşivlenmiş oyuna yeni kayıt yapılamaz.')
    values = {
        'rating': data.rating,
        'text': data.text,
        'is_spoiler': data.is_spoiler and bool(data.text),
    }
    statement = insert(Review).values(user_id=owner.user_id, game_id=game.id, **values)
    db.execute(
        statement.on_conflict_do_update(
            constraint='uq_reviews_user_game', set_={**values, 'updated_at': func.now()}
        )
    )
    db.commit()
    return state(db, owner.user_id, game.id)


@router.delete('/reviews/{slug}', status_code=204)
def remove_review(slug: str, db: Database, owner: Writer):
    game = find_game(db, slug)
    db.execute(delete(Review).where(Review.user_id == owner.user_id, Review.game_id == game.id))
    db.commit()
    return Response(status_code=204, headers={'Cache-Control': 'no-store'})


@router.get('/stats')
def stats(db: Database, owner: Owner):
    library_count, completed = db.execute(
        select(func.count(), func.count().filter(LibraryEntry.status == 'completed')).where(
            LibraryEntry.user_id == owner.user_id
        )
    ).one()
    rating_count, review_count = db.execute(
        select(func.count(), func.count().filter(Review.text != '')).where(
            Review.user_id == owner.user_id
        )
    ).one()
    return {
        'libraryCount': library_count,
        'completedCount': completed,
        'ratingCount': rating_count,
        'reviewCount': review_count,
    }


@router.get('/library', response_model=LibraryList)
def library(
    db: Database,
    owner: Owner,
    q: Annotated[str, Query(max_length=100)] = '',
    status: Status | None = None,
    sort: Literal['newest', 'name'] = 'newest',
    limit: Annotated[int, Query(ge=1, le=100)] = 24,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    return library_data(
        db, owner.user_id, q=q, status=status, sort=sort, limit=limit, offset=offset
    )


def library_data(
    db, user_id, *, q='', status=None, sort='newest', limit=24, offset=0, public=False
):
    visibility = [Game.is_archived.is_(False)] if public else []
    # Durum sekmelerindeki sayılar arama filtresinden bağımsız kalır.
    counts_query = (
        select(LibraryEntry.status, func.count())
        .join(Game)
        .where(LibraryEntry.user_id == user_id, *visibility)
        .group_by(LibraryEntry.status)
    )
    counts = dict.fromkeys(STATUSES, 0)
    counts.update(dict(db.execute(counts_query).all()))

    conditions = [LibraryEntry.user_id == user_id, *visibility]
    if status:
        conditions.append(LibraryEntry.status == status)
    search_query = search_key(q.strip())
    if search_query:
        conditions.append(Game.search_title.contains(search_query, autoescape=True))

    total = db.scalar(select(func.count()).select_from(LibraryEntry).join(Game).where(*conditions))
    ordering = Game.search_title.asc() if sort == 'name' else LibraryEntry.created_at.desc()
    games_query = (
        select(LibraryEntry, Game, Review.rating)
        .join(Game, Game.id == LibraryEntry.game_id)
        .outerjoin(Review, (Review.game_id == Game.id) & (Review.user_id == user_id))
        .where(*conditions)
        .order_by(ordering, LibraryEntry.id.desc())
        .limit(limit)
        .offset(offset)
    )
    rows = db.execute(games_query).all()
    metrics = rating_stats(db, [game.id for _, game, _ in rows])
    return {
        'items': [
            {
                'game': game_data(game, db, metrics=metrics.get(game.id, (0, 0, 0))),
                'status': entry.status,
                'my_rating': rating,
            }
            for entry, game, rating in rows
        ],
        'total': total,
        'counts': counts,
        'limit': limit,
        'offset': offset,
    }
