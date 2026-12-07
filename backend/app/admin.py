"""Catalog management. Authorization is checked on every server request."""

from hashlib import sha256
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import (
    ConfigDict,
    Field,
    HttpUrl,
    StrictBool,
    ValidationError,
    field_validator,
    model_validator,
)
from sqlalchemy import func, select, text, update
from sqlalchemy.exc import IntegrityError
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile

from app.auth import Database, require_account, require_mutation
from app.auth_models import AuthSession
from app.game_covers import (
    MAX_UPLOAD_BYTES,
    backdrop_response,
    backdrop_url,
    cover_response,
    cover_url,
    normalize_cover,
)
from app.models import Game, Genre, Platform, Tag
from app.schemas import ApiModel
from app.search import search_key
from app.seed import reference

router = APIRouter(prefix='/api/admin', tags=['Administration'])

# Bundled templates remain an alternative; remote URLs and filesystem paths are never accepted.
ARTWORK = {}
for key in ('vault', 'echoes', 'neon', 'ashen', 'signal'):
    card = f'/assets/{key}-card.svg'
    ARTWORK[key] = {
        'card': card,
        'card_mobile': card if key == 'vault' else f'/assets/{key}-mobile-card.svg',
        'detail': '/assets/echoes-detail.svg' if key == 'echoes' else card,
        'detail_mobile': '/assets/echoes-mobile-detail.svg' if key == 'echoes' else card,
        'feature': '/assets/echoes-feature.svg' if key == 'echoes' else card,
        'feature_mobile': '/assets/echoes-mobile-feature.svg' if key == 'echoes' else card,
    }
Cover = Literal['vault', 'echoes', 'neon', 'ashen', 'signal', 'upload']


def require_admin(session: Annotated[AuthSession, Depends(require_account)]):
    if session.user.role != 'admin':
        raise HTTPException(
            403, 'Bu alan yalnızca yöneticilere açık.', headers={'Cache-Control': 'no-store'}
        )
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
    backdrop_mode: Literal['auto', 'upload', 'none'] = 'auto'
    popularity: int = Field(strict=True, ge=0, le=1000000)
    supports_completion: StrictBool = False
    main_story_hours: float | None = Field(default=None, ge=0.5, le=10000, allow_inf_nan=False)
    story_time_source: str | None = Field(default=None, max_length=1000)
    is_featured: StrictBool
    feature_text: str | None = Field(default=None, max_length=500)

    @field_validator('story_time_source')
    @classmethod
    def source_url(cls, value):
        if value is None:
            return None
        url = HttpUrl(value)
        if url.username or url.password:
            raise ValueError('Kaynak bağlantısında kullanıcı bilgisi bulunmamalı.')
        return str(url)

    @model_validator(mode='after')
    def story_time_pair(self):
        if (self.main_story_hours is None) != (self.story_time_source is None):
            raise ValueError('Hikâye süresi ve kaynak bağlantısını birlikte doldur.')
        if self.main_story_hours is not None and not self.supports_completion:
            raise ValueError('Hikâye süresi için bitirilebilir kampanya seçilmeli.')
        return self

    @field_validator('genres', 'platforms', 'tags', 'languages')
    @classmethod
    def clean_names(cls, values):
        result, seen = [], set()
        for value in values:
            value = value.strip()
            if (
                not value
                or len(value) > 64
                or any(ord(char) < 32 or ord(char) == 127 for char in value)
            ):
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
    backdrop_url: str | None
    cover_url: str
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
    return {
        **{
            name: getattr(game, name)
            for name in (
                'slug',
                'title',
                'theme',
                'description',
                'about',
                'languages',
                'mode',
                'popularity',
                'is_featured',
                'supports_completion',
                'backdrop_mode',
                'main_story_hours',
                'story_time_source',
                'feature_text',
                'is_archived',
                'is_demo',
            )
        },
        'cover': 'upload'
        if game.cover_version
        else next(
            (key for key, art in ARTWORK.items() if art['card'] == game.artwork['card']), 'vault'
        ),
        'cover_url': cover_url(game, admin=True),
        'backdrop_url': backdrop_url(game, admin=True),
        'genres': [item.name for item in game.genres],
        'platforms': [item.name for item in game.platforms],
        'tags': [item.name for item in game.tags],
    }


def catalog_lock(db):
    # Serializes catalog writes, including the one-featured-game handoff and new reference names.
    db.execute(text('SELECT pg_advisory_xact_lock(6172839401)'))


def find_game(db, slug):
    game = db.scalar(select(Game).where(Game.slug == slug))
    if game is None:
        raise HTTPException(404, 'Oyun bulunamadı.')
    return game


def apply_game(db, game, data, photo=None, backdrop=None):
    if data.cover == 'upload' and photo is None and not game.cover_version:
        raise HTTPException(422, 'Bir kapak görseli yükle veya hazır şablon seç.')
    if data.backdrop_mode == 'upload' and backdrop is None and not game.backdrop_version:
        raise HTTPException(422, 'Arka plan görselini yükle veya otomatik görünümü seç.')
    if data.is_featured and game.is_archived:
        raise HTTPException(409, 'Arşivdeki oyunu önce yayına geri al.')
    if data.is_featured:
        # Flush removal of the previous selection before setting the new one (unique index).
        db.execute(update(Game).where(Game.is_featured.is_(True)).values(is_featured=False))
        db.flush()
    for name in (
        'title',
        'theme',
        'description',
        'about',
        'languages',
        'mode',
        'popularity',
        'is_featured',
        'supports_completion',
    ):
        setattr(game, name, getattr(data, name))
    game.feature_text = data.feature_text or None
    if not data.supports_completion:
        game.main_story_hours = game.story_time_source = None
    # Older clients omit these fields; unrelated edits must not erase researched times.
    if 'main_story_hours' in data.model_fields_set or 'story_time_source' in data.model_fields_set:
        game.main_story_hours = data.main_story_hours
        game.story_time_source = data.story_time_source
    if data.cover == 'upload':
        if photo is not None:
            game.cover_image = photo
            game.cover_version = sha256(photo).hexdigest()
        game.artwork = ARTWORK['vault'].copy()
    else:
        game.artwork = ARTWORK[data.cover].copy()
        game.cover_image = game.cover_version = None
    if 'backdrop_mode' in data.model_fields_set or game.id is None:
        game.backdrop_mode = data.backdrop_mode
        if data.backdrop_mode == 'upload':
            if backdrop is not None:
                game.backdrop_image = backdrop
                game.backdrop_version = sha256(backdrop).hexdigest()
        elif data.backdrop_mode == 'auto':
            game.backdrop_image = game.backdrop_version = None
    game.genres = [reference(db, Genre, name) for name in data.genres]
    game.platforms = [reference(db, Platform, name) for name in data.platforms]
    game.tags = [reference(db, Tag, name) for name in data.tags]


@router.get('/games', response_model=AdminList)
def list_games(
    db: Database,
    _admin: Admin,
    response: Response,
    q: Annotated[str, Query(max_length=100)] = '',
    status: Literal['all', 'active', 'archived'] = 'all',
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    response.headers['Cache-Control'] = 'no-store'
    conditions = []
    if query := search_key(q.strip()):
        conditions.append(Game.search_title.contains(query, autoescape=True))
    if status != 'all':
        conditions.append(Game.is_archived.is_(status == 'archived'))
    total = db.scalar(select(func.count()).select_from(Game).where(*conditions))
    games = db.scalars(
        select(Game)
        .where(*conditions)
        .order_by(Game.search_title, Game.slug)
        .limit(limit)
        .offset(offset)
    ).all()
    return {
        'items': [admin_data(game) for game in games],
        'total': total,
        'limit': limit,
        'offset': offset,
    }


@router.post('/games', response_model=AdminGame, status_code=201)
def create_game(data: GameInput, db: Database, _admin: Writer, response: Response):
    response.headers['Cache-Control'] = 'no-store'
    return save_new_game(data, db)


def save_new_game(data, db, photo=None, backdrop=None):
    catalog_lock(db)
    if db.scalar(select(Game.id).where(Game.slug == data.slug)):
        raise HTTPException(409, 'Bu bağlantı adı zaten kullanılıyor.')
    game = Game(slug=data.slug, rating=0, review_previews=[], is_demo=False, is_archived=False)
    apply_game(db, game, data, photo, backdrop)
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
    return save_edited_game(slug, data, db)


def save_edited_game(slug, data, db, photo=None, backdrop=None):
    if data.slug != slug:
        raise HTTPException(422, 'Oyunun bağlantı adı sonradan değiştirilemez.')
    catalog_lock(db)
    game = find_game(db, slug)
    apply_game(db, game, data, photo, backdrop)
    db.commit()
    return admin_data(game)


async def uploaded_input(request: Request, *, allow_backdrop=False):
    # Bound the stream before multipart parsing; each decoded image has its own limit.
    if request.headers.get('content-type', '').split(';')[0].lower() != 'multipart/form-data':
        raise HTTPException(415, 'Görseli oyun formundan dosya olarak yükle.')
    raw = bytearray()
    file_limit = 2 if allow_backdrop else 1
    async for chunk in request.stream():
        if len(raw) + len(chunk) > MAX_UPLOAD_BYTES * file_limit + 69632:
            raise HTTPException(
                413, 'Görsel ve oyun bilgileri çok büyük. Her görsel en fazla 5 MB olabilir.'
            )
        raw.extend(chunk)

    async def receive():
        return {'type': 'http.request', 'body': bytes(raw), 'more_body': False}

    bounded = Request(request.scope, receive)
    async with bounded.form(max_files=file_limit, max_fields=1, max_part_size=65536) as form:
        names = set(form)
        allowed = {'game', 'cover', 'backdrop'} if allow_backdrop else {'game', 'cover'}
        if (
            'game' not in names
            or not names <= allowed
            or len(names) < 2
            or len(form.multi_items()) != len(names)
        ):
            raise HTTPException(422, 'Oyun bilgilerini ve en az bir görseli gönder.')
        metadata = form['game']
        if not isinstance(metadata, str) or len(metadata.encode('utf-8')) > 65536:
            raise HTTPException(422, 'Oyun bilgilerini kontrol et.')
        try:
            data = GameInput.model_validate_json(metadata)
        except ValidationError:
            raise HTTPException(
                422,
                'Oyun bilgilerini kontrol et. Zorunlu alanları ve uzunluk sınırlarını gözden geçir.',
            ) from None
        photos = {}
        for name in ('cover', 'backdrop'):
            if name not in names:
                continue
            file = form[name]
            if not isinstance(file, UploadFile):
                raise HTTPException(422, 'Görseli dosya olarak yükle.')
            if file.content_type not in ('image/jpeg', 'image/png', 'image/webp'):
                raise HTTPException(415, 'JPG, PNG veya WebP dosyası seç.')
            selected_mode = data.cover if name == 'cover' else data.backdrop_mode
            if selected_mode != 'upload':
                raise HTTPException(
                    422, 'Yüklediğin görsel için yüklenen görsel seçeneği açık olmalı.'
                )
            photo = await file.read(MAX_UPLOAD_BYTES + 1)
            photos[name] = await run_in_threadpool(
                normalize_cover, photo, backdrop=name == 'backdrop'
            )
        return data, photos.get('cover'), photos.get('backdrop')


@router.post('/games-with-artwork', response_model=AdminGame, status_code=201)
@router.post('/games-with-cover', response_model=AdminGame, status_code=201)
async def create_with_cover(request: Request, db: Database, _admin: Writer, response: Response):
    response.headers['Cache-Control'] = 'no-store'
    data, photo, backdrop = await uploaded_input(
        request, allow_backdrop=request.url.path.endswith('with-artwork')
    )
    return await run_in_threadpool(save_new_game, data, db, photo, backdrop)


@router.put('/games/{slug}/with-artwork', response_model=AdminGame)
@router.put('/games/{slug}/with-cover', response_model=AdminGame)
async def edit_with_cover(
    slug: str, request: Request, db: Database, _admin: Writer, response: Response
):
    response.headers['Cache-Control'] = 'no-store'
    data, photo, backdrop = await uploaded_input(
        request, allow_backdrop=request.url.path.endswith('with-artwork')
    )
    return await run_in_threadpool(save_edited_game, slug, data, db, photo, backdrop)


@router.get('/games/{slug}/backdrop/{version}.webp')
def admin_backdrop(slug: str, version: str, db: Database, _admin: Admin):
    return backdrop_response(find_game(db, slug), version, admin=True)


@router.get('/games/{slug}/cover/{version}.webp')
def admin_cover(slug: str, version: str, db: Database, _admin: Admin):
    return cover_response(find_game(db, slug), version)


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
