"""Catalog management. Authorization is checked on every server request."""
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import ConfigDict, Field, StrictBool, field_validator
from sqlalchemy import func, select, text, update
from sqlalchemy.exc import IntegrityError

from app.auth import Database, require_account, require_mutation
from app.auth_models import AuthSession
from app.models import Game, Genre, Platform, Tag
from app.schemas import ApiModel
from app.search import search_key
from app.seed import reference

router = APIRouter(prefix='/api/admin', tags=['Administration'])

# Only bundled assets may be chosen. Admin input never becomes a remote URL or file path.
ARTWORK = {}
for key in ('vault', 'echoes', 'neon', 'ashen', 'signal'):
    card = f'/assets/{key}-card.svg'
    ARTWORK[key] = {
        'card': card, 'card_mobile': card if key == 'vault' else f'/assets/{key}-mobile-card.svg',
        'detail': '/assets/echoes-detail.svg' if key == 'echoes' else card,
        'detail_mobile': '/assets/echoes-mobile-detail.svg' if key == 'echoes' else card,
        'feature': '/assets/echoes-feature.svg' if key == 'echoes' else card,
        'feature_mobile': '/assets/echoes-mobile-feature.svg' if key == 'echoes' else card,
    }
Cover = Literal['vault', 'echoes', 'neon', 'ashen', 'signal']


def require_admin(session: Annotated[AuthSession, Depends(require_account)]):
    if session.user.role != 'admin':
        raise HTTPException(403, 'Bu alan yalnızca yöneticilere açık.', headers={'Cache-Control': 'no-store'})
    return session


Admin = Annotated[AuthSession, Depends(require_admin)]


def admin_mutation(_admin: Admin, session: Annotated[AuthSession, Depends(require_mutation)]):
    return session


Writer = Annotated[AuthSession, Depends(admin_mutation)]


class GameInput(ApiModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)
    slug: str = Field(min_length=1, max_length=120, pattern=r'^[a-z0-9]+(-[a-z0-9]+)*$')
    title: str = Field(min_length=1, max_length=200)
    theme: str = Field(min_length=1, max_length=100)
    description: str = Field(min_length=1, max_length=2000)
    about: str = Field(min_length=1, max_length=10000)
    genres: list[str] = Field(min_length=1, max_length=1)
    platforms: list[str] = Field(min_length=1, max_length=12)
    tags: list[str] = Field(max_length=12)
    languages: list[str] = Field(min_length=1, max_length=12)
    mode: str = Field(min_length=1, max_length=64)
    cover: Cover
    popularity: int = Field(strict=True, ge=0, le=1000000)
    is_featured: StrictBool
    feature_text: str | None = Field(default=None, max_length=500)

    @field_validator('genres', 'platforms', 'tags', 'languages')
    @classmethod
    def clean_names(cls, values):
        result, seen = [], set()
        for value in values:
            value = value.strip()
            if not value or len(value) > 64 or any(ord(char) < 32 or ord(char) == 127 for char in value):
                raise ValueError('Her değer 1–64 karakter ve tek satır olmalı.')
            if value.casefold() not in seen:
                result.append(value)
                seen.add(value.casefold())
        return result

    @field_validator('title', 'theme', 'mode')
    @classmethod
    def single_line(cls, value):
        if any(ord(char) < 32 or ord(char) == 127 for char in value):
            raise ValueError('Bu alan tek satır olmalı.')
        return value

    @field_validator('title')
    @classmethod
    def searchable_title(cls, value):
        if len(search_key(value)) > 240:
            raise ValueError('Oyun adı arama alanına sığmıyor; daha kısa bir ad kullan.')
        return value


class AdminGame(GameInput):
    is_archived: bool
    is_demo: bool


class AdminList(ApiModel):
    items: list[AdminGame]
    total: int
    limit: int
    offset: int


class ArchiveInput(ApiModel):
    model_config = ConfigDict(extra='forbid')
    is_archived: StrictBool


def admin_data(game):
    return {**{name: getattr(game, name) for name in (
        'slug', 'title', 'theme', 'description', 'about', 'languages', 'mode', 'popularity',
        'is_featured', 'feature_text', 'is_archived', 'is_demo')},
        'cover': next((key for key, art in ARTWORK.items() if art['card'] == game.artwork['card']), 'echoes'),
        'genres': [item.name for item in game.genres], 'platforms': [item.name for item in game.platforms],
        'tags': [item.name for item in game.tags]}


def catalog_lock(db):
    # Serializes catalog writes, including the one-featured-game handoff and new reference names.
    db.execute(text('SELECT pg_advisory_xact_lock(6172839401)'))


def find_game(db, slug):
    game = db.scalar(select(Game).where(Game.slug == slug))
    if game is None:
        raise HTTPException(404, 'Oyun bulunamadı.')
    return game


def apply_game(db, game, data):
    if data.is_featured and game.is_archived:
        raise HTTPException(409, 'Arşivdeki oyunu önce yayına geri al.')
    if data.is_featured:
        # Flush removal of the previous selection before setting the new one (unique index).
        db.execute(update(Game).where(Game.is_featured.is_(True)).values(is_featured=False))
        db.flush()
    for name in ('title', 'theme', 'description', 'about', 'languages', 'mode', 'popularity', 'is_featured'):
        setattr(game, name, getattr(data, name))
    game.feature_text = data.feature_text or None
    game.artwork = ARTWORK[data.cover].copy()
    game.genres = [reference(db, Genre, name) for name in data.genres]
    game.platforms = [reference(db, Platform, name) for name in data.platforms]
    game.tags = [reference(db, Tag, name) for name in data.tags]


@router.get('/games', response_model=AdminList)
def list_games(db: Database, _admin: Admin, response: Response,
               q: Annotated[str, Query(max_length=100)] = '',
               status: Literal['all', 'active', 'archived'] = 'all',
               limit: Annotated[int, Query(ge=1, le=100)] = 20,
               offset: Annotated[int, Query(ge=0)] = 0):
    response.headers['Cache-Control'] = 'no-store'
    conditions = []
    if query := search_key(q.strip()):
        conditions.append(Game.search_title.contains(query, autoescape=True))
    if status != 'all':
        conditions.append(Game.is_archived.is_(status == 'archived'))
    total = db.scalar(select(func.count()).select_from(Game).where(*conditions))
    games = db.scalars(select(Game).where(*conditions).order_by(Game.search_title, Game.slug).limit(limit).offset(offset)).all()
    return {'items': [admin_data(game) for game in games], 'total': total, 'limit': limit, 'offset': offset}


@router.post('/games', response_model=AdminGame, status_code=201)
def create_game(data: GameInput, db: Database, _admin: Writer, response: Response):
    response.headers['Cache-Control'] = 'no-store'
    catalog_lock(db)
    if db.scalar(select(Game.id).where(Game.slug == data.slug)):
        raise HTTPException(409, 'Bu bağlantı adı zaten kullanılıyor.')
    game = Game(slug=data.slug, rating=0, review_previews=[], is_demo=False, is_archived=False)
    apply_game(db, game, data)
    db.add(game)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, 'Katalog değişti. Sayfayı yenileyip tekrar dene.') from None
    return admin_data(game)


@router.put('/games/{slug}', response_model=AdminGame)
def edit_game(slug: str, data: GameInput, db: Database, _admin: Writer, response: Response):
    response.headers['Cache-Control'] = 'no-store'
    if data.slug != slug:
        raise HTTPException(422, 'Oyunun bağlantı adı sonradan değiştirilemez.')
    catalog_lock(db)
    game = find_game(db, slug)
    apply_game(db, game, data)
    db.commit()
    return admin_data(game)


@router.put('/games/{slug}/archive', response_model=AdminGame)
def archive_game(slug: str, data: ArchiveInput, db: Database, _admin: Writer, response: Response):
    response.headers['Cache-Control'] = 'no-store'
    catalog_lock(db)
    game = find_game(db, slug)
    game.is_archived = data.is_archived
    if data.is_archived:
        game.is_featured = False
    db.commit()
    return admin_data(game)
