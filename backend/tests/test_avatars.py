from account_helpers import register_and_login
from io import BytesIO

from fastapi.testclient import TestClient
from PIL import Image, PngImagePlugin
import pytest
from sqlalchemy import inspect, select
from sqlalchemy.orm import Session

from app.auth_models import Profile
from app.avatars import MAX_UPLOAD_BYTES, normalize_photo

ORIGIN = {'Origin': 'http://127.0.0.1:5173'}


@pytest.fixture
def player(catalog):
    client, engine, _ = catalog
    response = register_and_login(client, json={'username': 'AvatarPlayer', 'email': 'avatar@example.com',
        'password': 'A long avatar testing passphrase!'}, headers=ORIGIN)
    assert response.status_code == 200
    return client, {**ORIGIN, 'X-CSRF-Token': response.json()['csrfToken']}, engine


def photo(format='PNG', size=(640, 400)):
    output = BytesIO()
    image = Image.new('RGB', size, (30, 150, 90))
    metadata = PngImagePlugin.PngInfo()
    metadata.add_text('private', 'Secret GPS metadata')
    image.save(output, format, **({'pnginfo': metadata} if format == 'PNG' else {}))
    return output.getvalue()


def upload(client, headers, content=None, mime='image/png'):
    return client.post('/api/account/avatar/upload', content=photo() if content is None else content,
        headers={**headers, 'Content-Type': mime})


def test_presets_save_persist_and_reset(player):
    client, headers, _ = player
    options = client.get('/api/avatars').json()['items']
    assert len(options) == 6 and len({item['key'] for item in options}) == 6
    assert client.get('/api/account').json()['avatar'] is None
    for item in options:
        response = client.put('/api/account/avatar', json={'key': item['key']}, headers=headers)
        assert response.status_code == 200 and response.headers['Cache-Control'] == 'no-store'
        assert response.json()['avatar'] == {'key': item['key'], 'url': item['url']}
    assert client.get('/api/auth/me').json()['user']['avatar']['key'] == options[-1]['key']
    assert client.delete('/api/account/avatar', headers=headers).json()['avatar'] is None
    assert client.get('/api/account/avatar/image').status_code == 404


@pytest.mark.parametrize('format,mime', [('PNG', 'image/png'), ('JPEG', 'image/jpeg'), ('WEBP', 'image/webp')])
def test_photo_is_normalized_private_metadata_free_and_deferred(player, format, mime):
    client, headers, engine = player
    response = upload(client, headers, photo(format), mime)
    assert response.status_code == 200
    avatar = response.json()['avatar']
    assert avatar['key'] == 'upload' and avatar['url'].startswith('/api/account/avatar/image?v=')
    response = client.get(avatar['url'])
    assert response.status_code == 200 and response.headers['Content-Type'] == 'image/webp'
    assert 'no-store' in response.headers['Cache-Control'] and response.headers['X-Content-Type-Options'] == 'nosniff'
    with Image.open(BytesIO(response.content)) as image:
        assert image.size == (512, 512) and image.format == 'WEBP'
        assert not image.getexif() and 'private' not in image.info
    with Session(engine) as db:
        profile = db.scalars(select(Profile)).one()
        assert 'avatar_image' in inspect(profile).unloaded
    assert client.get('/api/account').json()['avatar'] == avatar
    # Replacing a photo with a preset releases stored bytes.
    client.put('/api/account/avatar', json={'key': 'robot'}, headers=headers)
    with Session(engine) as db:
        assert db.scalars(select(Profile.avatar_image)).one() is None
    assert client.get(avatar['url']).status_code == 404


def test_invalid_files_and_preset_keys_preserve_existing_avatar(player):
    client, headers, _ = player
    client.put('/api/account/avatar', json={'key': 'knight'}, headers=headers)
    for key in ('../robot', 'upload', 'https://bad.example/image.svg', 'invalid'):
        assert client.put('/api/account/avatar', json={'key': key}, headers=headers).status_code == 422
    assert upload(client, headers, b'<svg onload="bad()"/>').status_code == 422
    assert upload(client, headers, b'bad', 'image/svg+xml').status_code == 415
    assert upload(client, headers, b'x' * (MAX_UPLOAD_BYTES + 1)).status_code == 413
    assert upload(client, headers, photo(size=(4001, 4000))).status_code == 422
    assert upload(client, headers, photo()[:60]).status_code == 422
    assert client.get('/api/account').json()['avatar']['key'] == 'knight'


def test_auth_csrf_and_other_accounts_cannot_read_or_change_photos(player):
    client, headers, _ = player
    assert upload(client, ORIGIN).status_code == 403
    assert upload(client, {**headers, 'Origin': 'https://attacker.example'}).status_code == 403
    avatar = upload(client, headers).json()['avatar']
    with TestClient(client.app) as guest:
        assert guest.get(avatar['url']).status_code == 401
        assert upload(guest, headers).status_code == 401
        assert guest.put('/api/account/avatar', json={'key': 'robot'}, headers=headers).status_code == 401
        response = register_and_login(guest, json={'username': 'OtherAvatar', 'email': 'other@example.com',
            'password': 'Another long avatar passphrase!'}, headers=ORIGIN)
        other_headers = {**ORIGIN, 'X-CSRF-Token': response.json()['csrfToken']}
        assert guest.get(avatar['url']).status_code == 404
        assert guest.put('/api/account/avatar', json={'key': 'robot', 'userId': client.get('/api/account').json()['id']}, headers=other_headers).status_code == 422
        assert guest.delete('/api/account/avatar', headers=other_headers).status_code == 200
    assert client.get(avatar['url']).status_code == 200
    assert client.delete('/api/account/avatar', headers=headers).json()['avatar'] is None
    assert client.get(avatar['url']).status_code == 404


def test_exif_orientation_is_applied_before_metadata_is_removed():
    image = Image.new('RGB', (80, 40), 'red')
    exif = Image.Exif()
    exif[274] = 6
    output = BytesIO()
    image.save(output, 'JPEG', exif=exif)
    with Image.open(BytesIO(normalize_photo(output.getvalue()))) as clean:
        assert clean.size == (512, 512) and not clean.getexif()
