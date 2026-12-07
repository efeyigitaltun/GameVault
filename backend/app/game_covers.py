"""Normalize uploaded pixels and serve covers through catalog visibility checks."""

from io import BytesIO
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import select

from app.auth import AuthSession, Database, current_session
from app.models import Game
from app.personal_models import LibraryEntry, Review

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
router = APIRouter(tags=['Game covers'])


def normalize_cover(raw: bytes, *, backdrop=False) -> bytes:
    if not raw:
        raise HTTPException(422, 'Görsel dosyası boş. Başka bir dosya seç.')
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, 'Kapak görseli en fazla 5 MB olabilir.')
    try:
        with Image.open(BytesIO(raw), formats=['JPEG', 'PNG', 'WEBP']) as source:
            width, height = source.size
            if width * height > 16_000_000 or max(width, height) > 8192:
                raise HTTPException(
                    422, 'Görsel en fazla 16 megapiksel ve 8192 piksel kenar uzunluğunda olabilir.'
                )
            if getattr(source, 'is_animated', False):
                raise HTTPException(422, 'Hareketsiz bir kapak görseli seç.')
            source.load()
            oriented = ImageOps.exif_transpose(source)
            if oriented.width < 320 or oriented.height < 180:
                raise HTTPException(422, 'Kapak görseli en az 320 × 180 piksel olmalı.')
            if backdrop and (oriented.width < 640 or oriented.height < 360):
                raise HTTPException(422, 'Arka plan görseli en az 640 × 360 piksel olmalı.')
            oriented.thumbnail((2560, 1440) if backdrop else (1600, 1600), Image.Resampling.LANCZOS)
            clean = Image.new('RGBA', oriented.size)
            clean.paste(oriented.convert('RGBA'))
            output = BytesIO()
            clean.save(output, 'WEBP', quality=85, method=4)
            return output.getvalue()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(
            422, 'Görsel açılamadı. Geçerli bir JPG, PNG veya WebP dosyası seç.'
        ) from None


def cover_url(game: Game, *, admin=False) -> str:
    if game.cover_version:
        prefix = '/api/admin/games' if admin else '/api/games'
        return f'{prefix}/{game.slug}/cover/{game.cover_version}.webp'
    return game.artwork['card']


def backdrop_url(game: Game, *, admin=False) -> str | None:
    if not game.backdrop_version or (not admin and game.backdrop_mode != 'upload'):
        return None
    prefix = '/api/admin/games' if admin else '/api/games'
    return f'{prefix}/{game.slug}/backdrop/{game.backdrop_version}.webp'


def artwork_for(game: Game) -> dict:
    art = dict(game.artwork)
    if game.cover_version:
        art = dict.fromkeys(
            ('card', 'card_mobile', 'detail', 'detail_mobile', 'feature', 'feature_mobile'),
            cover_url(game),
        )
    art.update(backdrop=backdrop_url(game), backdrop_mode=game.backdrop_mode)
    return art


def cover_response(game: Game, version: str) -> Response:
    if not game.cover_version or version != game.cover_version or not game.cover_image:
        raise HTTPException(404, 'Kapak görseli bulunamadı.')
    return Response(
        game.cover_image,
        media_type='image/webp',
        headers={
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox",
        },
    )


def backdrop_response(game: Game, version: str, *, admin=False) -> Response:
    if (
        (not admin and game.backdrop_mode != 'upload')
        or version != game.backdrop_version
        or not game.backdrop_image
    ):
        raise HTTPException(404, 'Arka plan görseli bulunamadı.')
    return Response(
        game.backdrop_image,
        media_type='image/webp',
        headers={
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox",
        },
    )


def visible_game(slug, db, owner):
    game = db.scalar(select(Game).where(Game.slug == slug))
    if game is None:
        raise HTTPException(404, 'Görsel bulunamadı.')
    if game.is_archived:
        owned = owner and (
            db.scalar(
                select(LibraryEntry.id).where(
                    LibraryEntry.game_id == game.id, LibraryEntry.user_id == owner.user_id
                )
            )
            or db.scalar(
                select(Review.id).where(Review.game_id == game.id, Review.user_id == owner.user_id)
            )
        )
        if not owned:
            raise HTTPException(404, 'Görsel bulunamadı.')
    return game


@router.get('/api/games/{slug}/cover/{version}.webp')
def public_cover(
    slug: str,
    version: str,
    db: Database,
    owner: Annotated[AuthSession | None, Depends(current_session)],
):
    return cover_response(visible_game(slug, db, owner), version)


@router.get('/api/games/{slug}/backdrop/{version}.webp')
def public_backdrop(
    slug: str,
    version: str,
    db: Database,
    owner: Annotated[AuthSession | None, Depends(current_session)],
):
    return backdrop_response(visible_game(slug, db, owner), version)
