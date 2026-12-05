from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from pydantic import ConfigDict, Field, model_validator
from sqlalchemy import select

from app.auth import Account, AccountAvatar, account
from app.auth_models import Profile, User
from app.avatar_options import avatar_info
from app.personal import Database, Writer, LibraryList, Status, library_data, no_cache
from app.schemas import ApiModel

router = APIRouter(prefix='/api', tags=['Profile privacy'], dependencies=[Depends(no_cache)])
Username = Annotated[str, Path(pattern=r'^[a-zA-Z0-9_]{3,24}$')]
NO_CACHE = {'Cache-Control': 'no-store'}


class PrivacyInput(ApiModel):
    model_config = ConfigDict(extra='forbid')
    is_public: bool = Field(strict=True)
    library_is_public: bool = Field(strict=True)

    @model_validator(mode='after')
    def library_requires_public_profile(self):
        if self.library_is_public and not self.is_public:
            raise ValueError('Kütüphaneyi paylaşmak için profil herkese açık olmalı.')
        return self


class PublicPlayer(ApiModel):
    username: str
    display_name: str
    bio: str
    avatar: AccountAvatar | None
    library_is_public: bool


def public_user(db, username):
    user = db.scalar(
        select(User)
        .join(Profile)
        .where(
            Profile.username_key == username.lower(),
            User.is_active.is_(True),
            Profile.is_public.is_(True),
        )
    )
    if user is None:
        raise HTTPException(404, 'Profil görüntülenemiyor.', headers=NO_CACHE)
    return user


@router.put('/account/privacy', response_model=Account)
def save_privacy(data: PrivacyInput, db: Database, owner: Writer):
    profile = owner.user.profile
    profile.is_public = data.is_public
    profile.library_is_public = data.library_is_public
    db.commit()
    return account(owner.user)


@router.get('/players/{username}', response_model=PublicPlayer)
def player(username: Username, db: Database):
    user = public_user(db, username)
    profile = user.profile
    return PublicPlayer(
        username=profile.username,
        display_name=profile.display_name,
        bio=profile.bio,
        avatar=avatar_info(profile, profile.username),
        library_is_public=profile.library_is_public,
    )


@router.get('/players/{username}/library', response_model=LibraryList)
def public_library(
    username: Username,
    db: Database,
    q: Annotated[str, Query(max_length=100)] = '',
    status: Status | None = None,
    sort: Literal['newest', 'name'] = 'newest',
    limit: Annotated[int, Query(ge=1, le=100)] = 24,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    user = public_user(db, username)
    if not user.profile.library_is_public:
        raise HTTPException(403, 'Bu kütüphane gizli.', headers=NO_CACHE)
    return library_data(
        db, user.id, q=q, status=status, sort=sort, limit=limit, offset=offset, public=True
    )


@router.get('/players/{username}/avatar')
def public_avatar(username: Username, db: Database):
    profile = public_user(db, username).profile
    if profile.avatar_key != 'upload' or not profile.avatar_image:
        raise HTTPException(404, 'Görsel görüntülenemiyor.', headers=NO_CACHE)
    return Response(
        content=profile.avatar_image,
        media_type='image/webp',
        headers={
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox",
        },
    )
