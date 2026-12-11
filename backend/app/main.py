import logging
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import func, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.admin import router as admin_router
from app.auth import AuthSession, current_session
from app.auth import router as auth_router
from app.avatars import router as avatars_router
from app.catalog import game_data, rating_stats, rating_totals
from app.character import router as character_router
from app.character_ai import router as character_ai_router
from app.community import router as community_router
from app.database import get_session
from app.email_verification import router as email_verification_router
from app.game_covers import router as game_covers_router
from app.game_lists import router as game_lists_router
from app.google_login import GoogleCallbackPrivacy
from app.google_login import router as google_router
from app.list_comment_replies import router as list_comment_replies_router
from app.models import Game, Genre, Platform, game_genres, game_platforms
from app.moderation import router as moderation_router
from app.password_reset import router as password_reset_router
from app.personal import router as personal_router
from app.personal_models import LibraryEntry, Review
from app.players import router as players_router
from app.review_replies import router as review_replies_router
from app.schemas import CatalogOptions, GameDetail, GameList
from app.search import game_search

DatabaseSession = Annotated[Session, Depends(get_session)]
logger = logging.getLogger(__name__)


def create_app() -> FastAPI:
    application = FastAPI(title='GameVault API', version='0.1.0')
    application.add_middleware(GoogleCallbackPrivacy)
    application.include_router(auth_router)
    application.include_router(personal_router)
    application.include_router(character_router)
    application.include_router(character_ai_router)
    application.include_router(avatars_router)
    application.include_router(players_router)
    application.include_router(admin_router)
    application.include_router(password_reset_router)
    application.include_router(email_verification_router)
    application.include_router(google_router)
    application.include_router(game_covers_router)
    application.include_router(review_replies_router)
    application.include_router(game_lists_router)
    application.include_router(community_router)
    application.include_router(list_comment_replies_router)
    application.include_router(moderation_router)

    @application.exception_handler(RequestValidationError)
    async def invalid_request(_request, error):
        # Validation responses must never echo submitted passwords or tokens.
        return JSONResponse(
            status_code=422,
            content={
                'detail': [
                    {'loc': list(item['loc']), 'msg': item['msg'], 'type': item['type']}
                    for item in error.errors()
                ]
            },
        )

    @application.exception_handler(SQLAlchemyError)
    async def database_error(_request, error):
        logger.error('Database operation failed (%s)', type(error).__name__)
        return JSONResponse(
            status_code=503,
            content={'detail': 'İşlem şu an tamamlanamıyor. Biraz sonra tekrar dene.'},
            headers={'Retry-After': '5'},
        )

    @application.get('/api/health', tags=['Health'])
    def health(session: DatabaseSession):
        session.execute(text('SELECT 1'))
        return {'status': 'ok', 'database': 'postgresql'}

    @application.get('/api/catalog/options', response_model=CatalogOptions, tags=['Catalog'])
    def options(session: DatabaseSession):
        genres = session.scalars(
            select(Genre)
            .join(game_genres)
            .join(Game)
            .where(Game.is_archived.is_(False))
            .distinct()
            .order_by(Genre.id)
        ).all()
        platforms = session.scalars(
            select(Platform)
            .join(game_platforms)
            .join(Game)
            .where(Game.is_archived.is_(False))
            .distinct()
            .order_by(Platform.id)
        ).all()
        return {
            'genres': [genre.name for genre in genres],
            'platforms': [platform.name for platform in platforms],
        }

    @application.get('/api/games', response_model=GameList, tags=['Catalog'])
    def list_games(
        session: DatabaseSession,
        q: Annotated[str, Query(max_length=100)] = '',
        genre: Annotated[str, Query(max_length=64)] = '',
        platform: Annotated[str, Query(max_length=64)] = '',
        sort: Literal['popular', 'rating', 'name'] = 'popular',
        limit: Annotated[int, Query(ge=1, le=100)] = 24,
        offset: Annotated[int, Query(ge=0)] = 0,
    ):
        conditions = [Game.is_archived.is_(False)]
        if q.strip():
            conditions.append(game_search(Game.search_title, q))
        if genre:
            conditions.append(Game.genres.any(Genre.name == genre))
        if platform:
            conditions.append(Game.platforms.any(Platform.name == platform))
        ordering = {
            'popular': Game.popularity.desc(),
            'rating': func.coalesce(rating_totals.c.average, Game.rating).desc(),
            'name': Game.search_title.asc(),
        }[sort]
        total = session.scalar(select(func.count()).select_from(Game).where(*conditions))
        rows = session.scalars(
            select(Game)
            .outerjoin(rating_totals, rating_totals.c.game_id == Game.id)
            .where(*conditions)
            .order_by(ordering, Game.slug)
            .limit(limit)
            .offset(offset)
        ).all()
        metrics = rating_stats(session, [game.id for game in rows])
        return {
            'items': [
                game_data(game, session, metrics=metrics.get(game.id, (0, 0, 0))) for game in rows
            ],
            'total': total,
            'limit': limit,
            'offset': offset,
        }

    @application.get('/api/games/featured', response_model=GameDetail | None, tags=['Catalog'])
    def featured(session: DatabaseSession):
        game = session.scalar(
            select(Game).where(Game.is_featured.is_(True), Game.is_archived.is_(False))
        )
        return game_data(game, session, detailed=True) if game else None

    @application.get('/api/games/{slug}', response_model=GameDetail, tags=['Catalog'])
    def game_detail(
        slug: str,
        response: Response,
        session: DatabaseSession,
        owner: Annotated[AuthSession | None, Depends(current_session)],
    ):
        response.headers['Cache-Control'] = 'no-store'
        game = session.scalar(select(Game).where(Game.slug == slug))
        if game is None:
            raise HTTPException(status_code=404, detail='Oyun bulunamadı.')
        if game.is_archived:
            owned = owner and (
                session.scalar(
                    select(LibraryEntry.id).where(
                        LibraryEntry.game_id == game.id, LibraryEntry.user_id == owner.user_id
                    )
                )
                or session.scalar(
                    select(Review.id).where(
                        Review.game_id == game.id, Review.user_id == owner.user_id
                    )
                )
            )
            if not owned:
                raise HTTPException(status_code=404, detail='Oyun bulunamadı.')
        return game_data(game, session, detailed=True)

    return application


app = create_app()
