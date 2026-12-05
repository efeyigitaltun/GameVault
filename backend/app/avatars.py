from hashlib import sha256
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import ConfigDict, Field
from starlette.concurrency import run_in_threadpool

from app.auth import Account, account
from app.avatar_options import PRESETS, PRESET_KEYS
from app.personal import Database, Owner, Writer, no_cache
from app.schemas import ApiModel

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 16_000_000
router = APIRouter(prefix='/api', tags=['Avatars'], dependencies=[Depends(no_cache)])


class PresetInput(ApiModel):
    model_config = ConfigDict(extra='forbid')
    key: str = Field(max_length=24)


def normalize_photo(raw: bytes) -> bytes:
    if not raw or len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, 'Fotoğraf en fazla 5 MB olabilir.')
    try:
        with Image.open(BytesIO(raw), formats=['JPEG', 'PNG', 'WEBP']) as source:
            width, height = source.size
            if width * height > MAX_PIXELS or max(width, height) > 8192:
                raise HTTPException(
                    422,
                    'Fotoğraf en fazla 16 megapiksel ve 8192 piksel kenar uzunluğunda olabilir.',
                )
            if getattr(source, 'is_animated', False):
                raise HTTPException(422, 'Hareketsiz bir fotoğraf seç.')
            source.load()
            oriented = ImageOps.exif_transpose(source)
            cropped = ImageOps.fit(
                oriented.convert('RGBA'), (512, 512), method=Image.Resampling.LANCZOS
            )
            # New pixels remove EXIF, GPS and arbitrary original metadata.
            clean = Image.new('RGBA', (512, 512))
            clean.paste(cropped)
            output = BytesIO()
            clean.save(output, 'WEBP', quality=85, method=4)
            return output.getvalue()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(
            422, 'Fotoğraf açılamadı. Geçerli bir JPG, PNG veya WebP dosyası seç.'
        ) from None


@router.get('/avatars')
def presets():
    return {'items': [{**item, 'url': f'/assets/avatars/{item["key"]}.svg'} for item in PRESETS]}


@router.put('/account/avatar', response_model=Account)
def choose_preset(data: PresetInput, db: Database, owner: Writer):
    if data.key not in PRESET_KEYS:
        raise HTTPException(422, 'Hazır avatarlardan birini seç.')
    profile = owner.user.profile
    profile.avatar_key = data.key
    profile.avatar_version = None
    profile.avatar_image = None
    db.commit()
    return account(owner.user)


@router.delete('/account/avatar', response_model=Account)
def reset_avatar(db: Database, owner: Writer):
    profile = owner.user.profile
    profile.avatar_key = profile.avatar_version = profile.avatar_image = None
    db.commit()
    return account(owner.user)


def save_photo(raw, db, owner):
    photo = normalize_photo(raw)
    profile = owner.user.profile
    profile.avatar_key = 'upload'
    profile.avatar_version = sha256(photo).hexdigest()
    profile.avatar_image = photo
    db.commit()
    return account(owner.user)


@router.post('/account/avatar/upload', response_model=Account)
async def upload_photo(request: Request, db: Database, owner: Writer):
    if request.headers.get('content-type', '').split(';')[0].lower() not in (
        'image/jpeg',
        'image/png',
        'image/webp',
    ):
        raise HTTPException(415, 'JPG, PNG veya WebP dosyası seç.')
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > MAX_UPLOAD_BYTES:
            raise HTTPException(413, 'Fotoğraf en fazla 5 MB olabilir.')
        raw.extend(chunk)
    return await run_in_threadpool(save_photo, bytes(raw), db, owner)


@router.get('/account/avatar/image')
def own_photo(owner: Owner):
    profile = owner.user.profile
    if profile.avatar_key != 'upload' or not profile.avatar_image:
        raise HTTPException(404, 'Profil fotoğrafı bulunamadı.')
    return Response(
        content=profile.avatar_image,
        media_type='image/webp',
        headers={
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox",
        },
    )
