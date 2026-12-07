import json
from io import BytesIO

import pytest
from alembic import command
from app.game_covers import normalize_cover
from app.models import Game
from fastapi import HTTPException
from PIL import Image
from sqlalchemy import select
from sqlalchemy.orm import Session
from test_admin import managers as managers  # noqa: PLC0414
from test_admin import payload
from test_game_covers import photo


def upload(client, headers, data, *, slug=None, cover=None, backdrop=None):
    files = {'game': (None, json.dumps(data))}
    for key, value in (('cover', cover), ('backdrop', backdrop)):
        if value is not None:
            files[key] = ('../picture.png', value, 'image/png')
    url = f'/api/admin/games/{slug}/with-artwork' if slug else '/api/admin/games-with-artwork'
    return client.request('PUT' if slug else 'POST', url, files=files, headers=headers)


def test_admin_can_independently_create_replace_hide_and_restore_backdrop(managers):
    admin, headers, _, _, guest, _ = managers
    data = payload(
        cover='upload',
        backdropMode='upload',
        isFeatured=True,
        mainStoryHours=16,
        storyTimeSource='https://example.com/story',
        platforms=['PC', 'PlayStation 5', 'Nintendo Switch 2'],
    )
    saved = upload(admin, headers, data, cover=photo(size=(600, 900)), backdrop=photo()).json()
    assert saved['backdropMode'] == 'upload'
    assert saved['backdropUrl'].startswith('/api/admin/games/new-adventure/backdrop/')
    game = guest.get('/api/games/new-adventure').json()
    cover, backdrop = game['artwork']['card'], game['artwork']['backdrop']
    assert cover != backdrop and guest.get(backdrop).status_code == 200
    assert guest.get('/api/games/featured').json()['artwork']['backdrop'] == backdrop
    assert game['storyTime']['hours'] == 16
    assert 'Nintendo Switch 2' in game['platforms']
    # A legacy edit that does not know about backdrops must preserve the background and hours.
    old_client = payload(cover='upload', title='Yeni başlık')
    response = upload(
        admin, headers, old_client, slug='new-adventure', cover=photo(color=(160, 50, 20))
    )
    assert response.status_code == 200
    changed = guest.get('/api/games/new-adventure').json()
    assert changed['artwork']['backdrop'] == backdrop and changed['artwork']['card'] != cover
    assert changed['storyTime']['hours'] == 16
    replace = payload(cover='upload', backdropMode='upload')
    response = upload(
        admin, headers, replace, slug='new-adventure', backdrop=photo(color=(20, 160, 50))
    )
    assert response.status_code == 200
    changed = guest.get('/api/games/new-adventure').json()
    assert changed['artwork']['backdrop'] != backdrop and guest.get(backdrop).status_code == 404
    current_cover = changed['artwork']['card']
    current_backdrop = changed['artwork']['backdrop']
    hidden = admin.put(
        '/api/admin/games/new-adventure',
        json=payload(cover='upload', backdropMode='none'),
        headers=headers,
    )
    assert hidden.status_code == 200
    assert guest.get(current_backdrop).status_code == 404
    assert admin.get(hidden.json()['backdropUrl']).status_code == 200
    assert (
        admin.put(
            '/api/admin/games/new-adventure',
            json=payload(cover='upload', backdropMode='upload'),
            headers=headers,
        ).status_code
        == 200
    )
    assert guest.get('/api/games/new-adventure').json()['artwork']['backdrop'] == current_backdrop

    for mode in ('none', 'auto'):
        assert (
            admin.put(
                '/api/admin/games/new-adventure',
                json=payload(cover='upload', backdropMode=mode),
                headers=headers,
            ).status_code
            == 200
        )
        art = guest.get('/api/games/new-adventure').json()['artwork']
        assert (
            art['backdropMode'] == mode and art['backdrop'] is None and art['card'] == current_cover
        )


def test_bad_combined_upload_is_atomic(managers):
    admin, headers, _, _, guest, _ = managers
    data = payload(backdropMode='upload')
    assert upload(admin, headers, data, backdrop=photo()).status_code == 201
    before = guest.get('/api/games/new-adventure').json()
    for cover, backdrop in (
        (photo(), b'bad image'),
        (b'bad image', photo()),
        (photo(), photo(size=(639, 360))),
    ):
        bad = payload(
            cover='upload', backdropMode='upload', title='Kaydedilmemeli', isFeatured=True
        )
        assert (
            upload(
                admin, headers, bad, slug='new-adventure', cover=cover, backdrop=backdrop
            ).status_code
            == 422
        )
        assert guest.get('/api/games/new-adventure').json() == before
        assert guest.get('/api/games/featured').json()['slug'] == 'echoes-of-eden'
    assert (
        admin.post(
            '/api/admin/games',
            json=payload(slug='missing-art', backdropMode='upload'),
            headers=headers,
        ).status_code
        == 422
    )


def test_backdrop_requires_admin_origin_csrf_and_has_archived_visibility(managers):
    admin, headers, player, personal, guest, _ = managers
    data = payload(backdropMode='upload')
    assert upload(guest, headers, data, backdrop=photo()).status_code == 401
    assert upload(player, personal, data, backdrop=photo()).status_code == 403
    for invalid in ({'Origin': headers['Origin']}, {**headers, 'Origin': 'https://other.example'}):
        assert upload(admin, invalid, data, backdrop=photo()).status_code == 403
    response = upload(admin, headers, data, backdrop=photo())
    assert response.status_code == 201
    admin_url = response.json()['backdropUrl']
    url = guest.get('/api/games/new-adventure').json()['artwork']['backdrop']
    assert guest.get(url).headers['cache-control'] == 'no-store'
    player.put('/api/me/library/new-adventure', json={'status': 'playing'}, headers=personal)
    admin.put('/api/admin/games/new-adventure/archive', json={'isArchived': True}, headers=headers)
    assert guest.get(url).status_code == 404
    assert player.get(url).status_code == 200
    assert player.get(admin_url).status_code == 403 and admin.get(admin_url).status_code == 200
    assert (
        admin.put(
            '/api/admin/games/new-adventure/archive', json={'isArchived': False}, headers=headers
        ).status_code
        == 200
    )
    assert guest.get(url).status_code == 200


def test_backdrop_normalization_removes_metadata_and_keeps_wide_resolution():
    clean = normalize_cover(photo(size=(3840, 2160)), backdrop=True)
    with Image.open(BytesIO(clean)) as image:
        assert image.size == (2560, 1440)
        assert 'private' not in image.info and not image.getexif()
    with pytest.raises(HTTPException):
        normalize_cover(photo(size=(640, 359)), backdrop=True)


def test_backdrop_migration_defaults_preserve_existing_game_artwork(catalog):
    client, engine, config = catalog
    before = client.get('/api/games/echoes-of-eden').json()
    with engine.begin() as connection:
        config.attributes['connection'] = connection
        command.downgrade(config, '0016_story_times')
        command.upgrade(config, 'head')
    after = client.get('/api/games/echoes-of-eden').json()
    assert before == after
    with Session(engine) as db:
        game = db.scalar(select(Game).where(Game.slug == 'echoes-of-eden'))
        assert game.backdrop_mode == 'auto' and game.backdrop_image is None


def test_downgrade_does_not_silently_discard_uploaded_backdrops(managers, catalog):
    admin, headers, _, _, guest, engine = managers
    assert (
        upload(admin, headers, payload(backdropMode='upload'), backdrop=photo()).status_code == 201
    )
    before = guest.get('/api/games/new-adventure').json()['artwork']['backdrop']
    with engine.begin() as connection:
        config = catalog[2]
        config.attributes['connection'] = connection
        with pytest.raises(RuntimeError, match='Export custom game backdrops'):
            command.downgrade(config, '0016_story_times')
    assert guest.get(before).status_code == 200
