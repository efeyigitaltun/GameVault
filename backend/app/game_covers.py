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


def normalize_cover(raw: bytes) -> bytes:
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
            oriented.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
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


def artwork_for(game: Game) -> dict:
    if not game.cover_version:
        return game.artwork
    url = cover_url(game)
    return dict.fromkeys(
        ('card', 'card_mobile', 'detail', 'detail_mobile', 'feature', 'feature_mobile'), url
    )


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


@router.get('/api/games/{slug}/cover/{version}.webp')
def public_cover(
    slug: str,
    version: str,
    db: Database,
    owner: Annotated[AuthSession | None, Depends(current_session)],
):
    game = db.scalar(select(Game).where(Game.slug == slug))
    if game is None:
        raise HTTPException(404, 'Kapak görseli bulunamadı.')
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
            raise HTTPException(404, 'Kapak görseli bulunamadı.')
    return cover_response(game, version)
