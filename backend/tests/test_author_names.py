from fastapi.testclient import TestClient
from test_google_login import ORIGIN, begin, complete
from test_google_login import google as google  # noqa: PLC0414 -- shared pytest fixture


def test_google_player_renames_existing_reviews_replies_and_list_comments(catalog, google):
    client, _, _ = catalog
    complete(client, begin(client), google)
    account = client.get('/api/account').json()
    username = account['username']
    headers = {**ORIGIN, 'X-CSRF-Token': client.get('/api/auth/me').json()['csrfToken']}
    assert (
        client.put(
            '/api/me/reviews/echoes-of-eden',
            json={'rating': 4.5, 'text': 'Keşif bölümlerini sevdim.'},
            headers=headers,
        ).status_code
        == 200
    )
    review = client.get('/api/games/echoes-of-eden').json()['reviews'][0]
    replies_url = f'/api/games/echoes-of-eden/reviews/{review["id"]}/replies'
    response = client.post(
        f'/api/me/reviews/{review["id"]}/replies',
        json={'text': 'Özellikle son bölümü.'},
        headers=headers,
    )
    assert response.status_code == 201
    created = client.post(
        '/api/me/lists',
        json={'title': 'Favoriler', 'isPublic': True, 'games': ['echoes-of-eden']},
        headers=headers,
    )
    assert created.status_code == 201
    list_id = created.json()['id']
    assert (
        client.post(
            f'/api/me/lists/{list_id}/comments',
            json={'text': 'İlk listem.'},
            headers=headers,
        ).status_code
        == 201
    )

    for name in ('Deniz', 'Deniz Oyuncu'):
        saved = client.put(
            '/api/account/profile',
            json={'displayName': name, 'bio': ''},
            headers=headers,
        )
        assert saved.status_code == 200
        assert saved.json()['username'] == username
        with TestClient(client.app) as guest:
            review = guest.get('/api/games/echoes-of-eden').json()['reviews'][0]
            reply = guest.get(replies_url).json()['items'][0]
            comment = guest.get(f'/api/lists/{list_id}/comments').json()['items'][0]
            for item in (review, reply, comment):
                assert item['author'] == username
                assert item['authorDisplayName'] == name
                assert item['authorAvatar'] is None
                assert 'email' not in item
    # Changing the visible name must not remove the author's editing permission.
    assert (
        client.put(
            '/api/me/reviews/echoes-of-eden',
            json={'rating': 4, 'text': 'Güncellenmiş inceleme.'},
            headers=headers,
        ).status_code
        == 200
    )
