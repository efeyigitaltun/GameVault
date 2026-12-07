from io import BytesIO
import json

from PIL import Image, PngImagePlugin
import pytest
from sqlalchemy import inspect, select
from sqlalchemy.orm import Session

from app.auth_models import User
from app.game_covers import MAX_UPLOAD_BYTES, normalize_cover
from app.models import Game
from test_admin import managers, payload


def photo(format='PNG', size=(1920, 1080), color=(80, 110, 150)):
    output = BytesIO()
    image = Image.new('RGB', size, color)
    metadata = PngImagePlugin.PngInfo()
    metadata.add_text('private', 'Private source metadata')
    image.save(output, format, **({'pnginfo': metadata} if format == 'PNG' else {}))
    return output.getvalue()


def upload(client, headers, *, slug=None, data=None, content=None, mime='image/png'):
    data = payload(cover='upload') if data is None else data
    files = {'game': (None, json.dumps(data)), 'cover': ('../../source.png', photo() if content is None else content, mime)}
    return client.request('PUT' if slug else 'POST', f'/api/admin/games/{slug}/with-cover' if slug else '/api/admin/games-with-cover',
                          files=files, headers=headers)


def editable(data):
    return {key: value for key, value in data.items() if key not in ('isDemo', 'isArchived', 'coverUrl', 'backdropUrl')}


@pytest.mark.parametrize('format,mime', [('PNG', 'image/png'), ('JPEG', 'image/jpeg'), ('WEBP', 'image/webp')])
def test_create_cover_reaches_catalog_detail_feature_and_normalizes_metadata(managers, format, mime):
    admin, headers, _, _, guest, engine = managers
    response = upload(admin, headers, data=payload(cover='upload', isFeatured=True), content=photo(format), mime=mime)
    assert response.status_code == 201 and response.json()['cover'] == 'upload'
    assert response.headers['cache-control'] == 'no-store'
    own_url = response.json()['coverUrl']
    public = guest.get('/api/games/new-adventure').json()
    url = public['artwork']['card']
    assert url.startswith('/api/games/new-adventure/cover/') and url.endswith('.webp')
    assert all(public['artwork'][key] == url for key in ('card', 'cardMobile', 'detail', 'detailMobile', 'feature', 'featureMobile'))
    assert guest.get('/api/games').json()['items'][0]['slug']  # Catalog remains valid.
    assert guest.get('/api/games/featured').json()['artwork']['feature'] == url
    result = guest.get(url)
    assert result.status_code == 200 and result.headers['content-type'] == 'image/webp'
    assert result.headers['cache-control'] == 'no-store' and result.headers['x-content-type-options'] == 'nosniff'
    assert admin.get(own_url).content == result.content
    assert guest.get(own_url).status_code == 401
    with Image.open(BytesIO(result.content)) as image:
        assert image.size == (1600, 900) and image.format == 'WEBP'
        assert not image.getexif() and 'private' not in image.info
    with Session(engine) as db:
        game = db.scalar(select(Game).where(Game.slug == 'new-adventure'))
        assert 'cover_image' in inspect(game).unloaded
        assert game.cover_version in url and len(game.cover_version) == 64


def test_edit_preserves_cover_replacement_changes_url_and_preset_removes_bytes(managers):
    admin, headers, _, _, guest, engine = managers
    saved = upload(admin, headers).json()
    first_url = guest.get('/api/games/new-adventure').json()['artwork']['card']
    body = editable(saved)
    body['title'] = 'Düzenlenen Oyun'
    r = admin.put('/api/admin/games/new-adventure', json=body, headers=headers)
    assert r.status_code == 200 and r.json()['coverUrl'] == saved['coverUrl']
    assert guest.get(first_url).status_code == 200
    r = upload(admin, headers, slug='new-adventure', data=body, content=photo(color=(200, 30, 70)))
    assert r.status_code == 200 and r.json()['coverUrl'] != saved['coverUrl']
    assert guest.get(first_url).status_code == 404
    second_url = guest.get('/api/games/new-adventure').json()['artwork']['card']
    body['cover'] = 'vault'
    assert admin.put('/api/admin/games/new-adventure', json=body, headers=headers).status_code == 200
    assert guest.get('/api/games/new-adventure').json()['artwork']['card'] == '/assets/vault-card.svg'
    assert guest.get(second_url).status_code == 404
    with Session(engine) as db:
        game = db.scalar(select(Game).where(Game.slug == 'new-adventure'))
        assert game.cover_version is None and game.cover_image is None


def test_archived_cover_is_private_to_history_owner_or_admin(managers):
    admin, headers, player, personal, guest, _ = managers
    saved = upload(admin, headers).json()
    public_url = guest.get('/api/games/new-adventure').json()['artwork']['card']
    player.put('/api/me/library/new-adventure', json={'status': 'playing'}, headers=personal)
    admin.put('/api/admin/games/new-adventure/archive', json={'isArchived': True}, headers=headers)
    assert guest.get(public_url).status_code == 404
    assert player.get(public_url).status_code == 200
    assert player.get(saved['coverUrl']).status_code == 403
    assert admin.get(saved['coverUrl']).status_code == 200
    assert player.get('/api/me/library').json()['items'][0]['game']['artwork']['card'] == public_url
    admin.put('/api/admin/games/new-adventure/archive', json={'isArchived': False}, headers=headers)
    assert guest.get(public_url).status_code == 200


def test_bad_upload_is_atomic_and_keeps_previous_game_cover_and_feature(managers):
    admin, headers, _, _, guest, _ = managers
    saved = upload(admin, headers).json()
    before = guest.get('/api/games/new-adventure').json()
    for raw, mime, status in ((b'', 'image/png', 422), (b'<svg onload="bad()"/>', 'image/svg+xml', 415),
                              (b'not a photo', 'image/png', 422), (photo(size=(319, 180)), 'image/png', 422),
                              (photo(size=(4001, 4000)), 'image/png', 422),
                              (b'x' * (MAX_UPLOAD_BYTES + 1), 'image/png', 413)):
        data = editable(saved)
        data.update(title='Kaydedilmemeli', isFeatured=True)
        response = upload(admin, headers, slug='new-adventure', data=data, content=raw, mime=mime)
        assert response.status_code == status
        assert guest.get('/api/games/new-adventure').json() == before
        assert guest.get('/api/games/featured').json()['slug'] == 'echoes-of-eden'
    assert upload(admin, headers, content=b'bad').status_code == 422
    assert admin.get('/api/admin/games').json()['total'] == 5


def test_malformed_missing_duplicate_fields_and_oversize_body_do_not_create_games(managers):
    admin, headers, _, _, _, _ = managers
    endpoint = '/api/admin/games-with-cover'
    for files in ({'game': (None, 'not-json'), 'cover': ('a.png', photo(), 'image/png')},
                  {'cover': ('a.png', photo(), 'image/png')},
                  [('game', (None, json.dumps(payload(cover='upload')))), ('game', (None, '{}')), ('cover', ('a.png', photo(), 'image/png'))],
                  {'game': (None, 'x' * 65537), 'cover': ('a.png', photo(), 'image/png')}):
        response = admin.post(endpoint, files=files, headers=headers)
        assert response.status_code in (400, 422)
    assert admin.post(endpoint, json=payload(), headers=headers).status_code == 415
    assert admin.post(endpoint, content=b'x' * (MAX_UPLOAD_BYTES + 69633), headers={**headers, 'Content-Type': 'multipart/form-data; boundary=test'}).status_code == 413
    assert admin.post('/api/admin/games', json=payload(cover='upload'), headers=headers).status_code == 422
    assert admin.get('/api/admin/games').json()['total'] == 4


def test_upload_requires_admin_origin_and_csrf_and_role_revocation(managers):
    admin, headers, player, personal, guest, engine = managers
    assert upload(guest, headers).status_code == 401
    assert upload(player, personal).status_code == 403
    for invalid in ({'Origin': headers['Origin']}, {**headers, 'Origin': 'https://other.example'}, {**headers, 'X-CSRF-Token': 'wrong'}):
        assert upload(admin, invalid).status_code == 403
    with Session(engine) as db, db.begin():
        user = db.scalar(select(User).where(User.email == 'admin@example.com'))
        user.role = 'user'
    assert upload(admin, headers).status_code == 403
    assert admin.get('/api/admin/games').status_code == 403


def test_upload_duplicate_slug_or_mismatched_edit_does_not_change_catalog(managers):
    admin, headers, _, _, guest, _ = managers
    assert upload(admin, headers).status_code == 201
    before = guest.get('/api/games/new-adventure').json()
    assert upload(admin, headers).status_code == 409
    assert upload(admin, headers, slug='neon-rush').status_code == 422
    assert upload(admin, headers, slug='missing', data=payload(slug='missing', cover='upload')).status_code == 404
    assert guest.get('/api/games/new-adventure').json() == before


def test_animated_webp_is_rejected():
    first = Image.new('RGB', (640, 400), (200, 20, 20))
    second = Image.new('RGB', (640, 400), (20, 200, 20))
    output = BytesIO()
    first.save(output, 'WEBP', save_all=True, append_images=[second], duration=100, loop=0)
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as error:
        normalize_cover(output.getvalue())
    assert error.value.status_code == 422


def test_jpeg_orientation_is_applied_without_retaining_exif():
    image = Image.new('RGB', (400, 640), (30, 80, 150))
    exif = Image.Exif()
    exif[274] = 6
    exif[270] = 'Private camera description'
    output = BytesIO()
    image.save(output, 'JPEG', exif=exif)
    with Image.open(BytesIO(normalize_cover(output.getvalue()))) as saved:
        assert saved.size == (640, 400) and not saved.getexif()
