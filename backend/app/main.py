from typing import Annotated, Literal
import logging

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from sqlalchemy import func, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import Game, Genre, Platform, game_genres, game_platforms
from app.schemas import CatalogOptions, GameDetail, GameList
from app.search import search_key
from app.auth import router as auth_router

DatabaseSession = Annotated[Session, Depends(get_session)]
logger = logging.getLogger(__name__)


def game_data(game: Game, *, detailed: bool = False) -> dict:
    result = {
        "slug": game.slug, "title": game.title,
        "genre": game.genres[0].name if game.genres else "",
        "theme": game.theme, "platforms": [item.name for item in game.platforms],
        "rating": game.rating, "artwork": game.artwork,
    }
    if detailed:
        result.update(
            description=game.description, about=game.about,
            languages=game.languages, mode=game.mode,
            tags=[tag.name for tag in game.tags], reviews=game.review_previews,
            feature_text=game.feature_text,
        )
    return result


def create_app() -> FastAPI:
    application = FastAPI(title="GameVault API", version="0.1.0")
    application.include_router(auth_router)

    @application.exception_handler(RequestValidationError)
    async def invalid_request(_request, error):
        # Validation responses must never echo submitted passwords or tokens.
        return JSONResponse(status_code=422, content={"detail": [
            {"loc": list(item["loc"]), "msg": item["msg"], "type": item["type"]}
            for item in error.errors()
        ]})

    @application.exception_handler(SQLAlchemyError)
    async def database_error(_request, error):
        logger.error("Database operation failed (%s)", type(error).__name__)
        return JSONResponse(
            status_code=503,
            content={"detail": "İşlem şu an tamamlanamıyor. Biraz sonra tekrar dene."},
            headers={"Retry-After": "5"},
        )

    @application.get("/api/health", tags=["Health"])
    def health(session: DatabaseSession):
        session.execute(text("SELECT 1"))
        return {"status": "ok", "database": "postgresql"}

    @application.get("/api/catalog/options", response_model=CatalogOptions, tags=["Catalog"])
    def options(session: DatabaseSession):
        genres = session.scalars(
            select(Genre).join(game_genres).join(Game)
            .where(Game.is_archived.is_(False)).distinct().order_by(Genre.id)
        ).all()
        platforms = session.scalars(
            select(Platform).join(game_platforms).join(Game)
            .where(Game.is_archived.is_(False)).distinct().order_by(Platform.id)
        ).all()
        return {
            "genres": [genre.name for genre in genres],
            "platforms": [platform.name for platform in platforms],
        }

    @application.get("/api/games", response_model=GameList, tags=["Catalog"])
    def list_games(
        session: DatabaseSession,
        q: Annotated[str, Query(max_length=100)] = "",
        genre: Annotated[str, Query(max_length=64)] = "",
        platform: Annotated[str, Query(max_length=64)] = "",
        sort: Literal["popular", "rating", "name"] = "popular",
        limit: Annotated[int, Query(ge=1, le=100)] = 24,
        offset: Annotated[int, Query(ge=0)] = 0,
    ):
        conditions = [Game.is_archived.is_(False)]
        if query := search_key(q.strip()):
            conditions.append(Game.search_title.contains(query, autoescape=True))
        if genre:
            conditions.append(Game.genres.any(Genre.name == genre))
        if platform:
            conditions.append(Game.platforms.any(Platform.name == platform))
        ordering = {"popular": Game.popularity.desc(), "rating": Game.rating.desc(), "name": Game.search_title.asc()}[sort]
        total = session.scalar(select(func.count()).select_from(Game).where(*conditions))
        rows = session.scalars(select(Game).where(*conditions).order_by(ordering, Game.slug).limit(limit).offset(offset)).all()
        return {"items": [game_data(game) for game in rows], "total": total, "limit": limit, "offset": offset}

    @application.get("/api/games/featured", response_model=GameDetail | None, tags=["Catalog"])
    def featured(session: DatabaseSession):
        game = session.scalar(select(Game).where(Game.is_featured.is_(True), Game.is_archived.is_(False)))
        return game_data(game, detailed=True) if game else None

    @application.get("/api/games/{slug}", response_model=GameDetail, tags=["Catalog"])
    def game_detail(slug: str, session: DatabaseSession):
        game = session.scalar(select(Game).where(Game.slug == slug, Game.is_archived.is_(False)))
        if game is None:
            raise HTTPException(status_code=404, detail="Oyun bulunamadı.")
        return game_data(game, detailed=True)

    return application


app = create_app()
