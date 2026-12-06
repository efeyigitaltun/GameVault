"""Player-created lists. Publication is a separate, explicit sharing choice."""

from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import ConfigDict, Field, StrictBool, field_validator
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert

from app.auth import AuthSession, current_session, throttle
from app.auth_models import Profile, User
from app.catalog import game_data, rating_stats
from app.game_list_models import PlayerList, PlayerListGame, PlayerListRating
from app.models import Game
from app.personal import Database, Writer, no_cache
from app.schemas import ApiModel, GameSummary

router = APIRouter(tags=['Player lists'], dependencies=[Depends(no_cache)])
Viewer = Annotated[AuthSession | None, Depends(current_session)]


class ListInput(ApiModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=100)
    description: str = Field(default='', max_length=1000)
    is_public: StrictBool = False
    games: list[str] = Field(min_length=1, max_length=100)

    @field_validator('games')
    @classmethod
    def unique_slugs(cls, values):
        if len(values) != len(set(values)) or any(
            not value or len(value) > 120 for value in values
        ):
            raise ValueError('Her oyun listede yalnızca bir kez bulunabilir.')
        return values


class ListRatingInput(ApiModel):
    model_config = ConfigDict(extra='forbid')
    rating: float = Field(strict=True, ge=0.5, le=5, multiple_of=0.5)


class ListView(ApiModel):
    id: int
    title: str
    description: str
    author: str
    is_owner: bool
    is_public: bool
    games: list[GameSummary]
    game_count: int
    rating: float | None
    rating_count: int
    my_rating: float | None
    updated_at: datetime


class ListsView(ApiModel):
    items: list[ListView]
    total: int
    limit: int
    offset: int


def find_list(db, list_id, viewer, *, lock=False, own=False):
    conditions = [PlayerList.id == list_id]
    if own:
        conditions.append(PlayerList.user_id == viewer.user_id)
    else:
        conditions.append(
            PlayerList.is_public.is_(True) | (PlayerList.user_id == viewer.user_id)
            if viewer
            else PlayerList.is_public.is_(True)
        )
    query = select(PlayerList).join(User).where(*conditions, User.is_active.is_(True))
    if lock:
        query = query.with_for_update(of=PlayerList)
    row = db.scalar(query)
    if row is None:
        raise HTTPException(404, 'Liste bulunamadı.')
    return row


def views(db, rows, viewer, *, detailed=False):
    if not rows:
        return []
    ids = [row.id for row in rows]
    authors = dict(
        db.execute(
            select(Profile.user_id, Profile.username).where(
                Profile.user_id.in_({row.user_id for row in rows})
            )
        ).all()
    )
    totals = {
        list_id: (float(average), count)
        for list_id, average, count in db.execute(
            select(PlayerListRating.list_id, func.avg(PlayerListRating.rating), func.count())
            .where(PlayerListRating.list_id.in_(ids))
            .group_by(PlayerListRating.list_id)
        )
    }
    own_ratings = (
        dict(
            db.execute(
                select(PlayerListRating.list_id, PlayerListRating.rating).where(
                    PlayerListRating.list_id.in_(ids), PlayerListRating.user_id == viewer.user_id
                )
            ).all()
        )
        if viewer
        else {}
    )
    games_by_list = {row.id: [] for row in rows}
    owners = {row.id: row.user_id for row in rows}
    game_rows = db.execute(
        select(PlayerListGame.list_id, Game)
        .join(Game)
        .where(PlayerListGame.list_id.in_(ids))
        .order_by(PlayerListGame.position)
    ).all()
    metrics = rating_stats(db, [game.id for _, game in game_rows])
    for list_id, game in game_rows:
        if not game.is_archived or (viewer and owners[list_id] == viewer.user_id):
            games_by_list[list_id].append(
                game_data(game, db, metrics=metrics.get(game.id, (0, 0, 0)))
            )
    result = []
    for row in rows:
        games = games_by_list[row.id]
        average, count = totals.get(row.id, (None, 0))
        result.append(
            {
                'id': row.id,
                'title': row.title,
                'description': row.description,
                'author': authors[row.user_id],
                'is_owner': bool(viewer and viewer.user_id == row.user_id),
                'is_public': row.is_public,
                'games': games if detailed else games[:5],
                'game_count': len(games),
                'rating': round(average, 1) if average is not None else None,
                'rating_count': count,
                'my_rating': own_ratings.get(row.id),
                'updated_at': row.updated_at,
            }
        )
    return result


@router.get('/api/lists', response_model=ListsView)
def list_lists(
    db: Database,
    viewer: Viewer,
    scope: Literal['public', 'mine'] = 'public',
    limit: Annotated[int, Query(ge=1, le=24)] = 12,
    offset: Annotated[int, Query(ge=0, le=100000)] = 0,
):
    if scope == 'mine' and viewer is None:
        raise HTTPException(401, 'Listelerini görmek için giriş yap.')
    conditions = [User.is_active.is_(True)]
    conditions.append(
        PlayerList.user_id == viewer.user_id if scope == 'mine' else PlayerList.is_public.is_(True)
    )
    totals = (
        select(
            PlayerListRating.list_id,
            func.count().label('votes'),
            func.avg(PlayerListRating.rating).label('score'),
        )
        .group_by(PlayerListRating.list_id)
        .subquery()
    )
    query = select(PlayerList).join(User).where(*conditions)
    if scope == 'public':
        query = query.outerjoin(totals, totals.c.list_id == PlayerList.id).order_by(
            func.coalesce(totals.c.votes, 0).desc(), func.coalesce(totals.c.score, 0).desc()
        )
    rows = db.scalars(
        query.order_by(PlayerList.updated_at.desc(), PlayerList.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return {
        'items': views(db, rows, viewer),
        'total': db.scalar(
            select(func.count()).select_from(PlayerList).join(User).where(*conditions)
        ),
        'limit': limit,
        'offset': offset,
    }


@router.get('/api/lists/{list_id}', response_model=ListView)
def list_detail(list_id: int, db: Database, viewer: Viewer):
    return views(db, [find_list(db, list_id, viewer)], viewer, detailed=True)[0]


def replace_games(db, row, slugs):
    games = db.scalars(select(Game).where(Game.slug.in_(slugs))).all()
    existing = set(
        db.scalars(select(PlayerListGame.game_id).where(PlayerListGame.list_id == row.id))
    )
    if len(games) != len(slugs) or any(
        game.is_archived and game.id not in existing for game in games
    ):
        raise HTTPException(422, 'Seçilen oyunlardan biri artık katalogda yok. Listeyi kontrol et.')
    by_slug = {game.slug: game for game in games}
    db.execute(delete(PlayerListGame).where(PlayerListGame.list_id == row.id))
    db.flush()
    db.add_all(
        [
            PlayerListGame(list_id=row.id, game_id=by_slug[slug].id, position=index)
            for index, slug in enumerate(slugs)
        ]
    )


@router.post('/api/me/lists', response_model=ListView, status_code=201)
def create_list(data: ListInput, db: Database, owner: Writer):
    throttle(db, f'list-write:{owner.user_id}', 30)
    # Serialize per-owner creation so concurrent requests cannot bypass the limit.
    db.scalar(select(User).where(User.id == owner.user_id).with_for_update(of=User))
    if (
        db.scalar(
            select(func.count()).select_from(PlayerList).where(PlayerList.user_id == owner.user_id)
        )
        >= 100
    ):
        raise HTTPException(409, 'En fazla 100 liste oluşturabilirsin.')
    row = PlayerList(
        user_id=owner.user_id,
        title=data.title,
        description=data.description,
        is_public=data.is_public,
    )
    db.add(row)
    db.flush()
    replace_games(db, row, data.games)
    db.commit()
    return views(db, [row], owner, detailed=True)[0]


@router.put('/api/me/lists/{list_id}', response_model=ListView)
def edit_list(list_id: int, data: ListInput, db: Database, owner: Writer):
    throttle(db, f'list-write:{owner.user_id}', 30)
    row = find_list(db, list_id, owner, own=True, lock=True)
    replace_games(db, row, data.games)
    row.title, row.description, row.is_public = data.title, data.description, data.is_public
    row.updated_at = datetime.now(UTC)
    db.commit()
    return views(db, [row], owner, detailed=True)[0]


@router.delete('/api/me/lists/{list_id}', status_code=204)
def remove_list(list_id: int, db: Database, owner: Writer):
    row = find_list(db, list_id, owner, own=True, lock=True)
    db.delete(row)
    db.commit()
    return Response(status_code=204)


@router.put('/api/me/lists/{list_id}/rating', response_model=ListView)
def rate_list(list_id: int, data: ListRatingInput, db: Database, owner: Writer):
    throttle(db, f'list-rate:{owner.user_id}', 100)
    row = find_list(db, list_id, owner, lock=True)
    if row.user_id == owner.user_id:
        raise HTTPException(409, 'Kendi listene puan veremezsin.')
    db.execute(
        insert(PlayerListRating)
        .values(list_id=list_id, user_id=owner.user_id, rating=data.rating)
        .on_conflict_do_update(index_elements=['list_id', 'user_id'], set_={'rating': data.rating})
    )
    db.commit()
    return views(db, [row], owner, detailed=True)[0]


@router.delete('/api/me/lists/{list_id}/rating', status_code=204)
def remove_rating(list_id: int, db: Database, owner: Writer):
    # A reader may retract an old vote even after the author makes the list private.
    db.execute(
        delete(PlayerListRating).where(
            PlayerListRating.list_id == list_id, PlayerListRating.user_id == owner.user_id
        )
    )
    db.commit()
    return Response(status_code=204)
