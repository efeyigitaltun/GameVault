from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth_models import Profile, User
from app.models import Game
from test_personal import players as players  # noqa: F401


def test_empty_statistics_do_not_use_demo_scores(catalog):
    client, _, _ = catalog
    game = client.get('/api/games/echoes-of-eden').json()
    stats = game['statistics']
    assert game['ratingCount'] == 0
    assert stats['ratingDistribution'] == [{'rating': i / 2, 'count': 0} for i in range(1, 11)]
    assert stats['libraryCount'] == stats['publicListCount'] == 0
    assert set(stats['libraryStatuses'].values()) == {0}


def test_distribution_tracks_half_ratings_updates_and_removals(players):
    a, ha, b, hb, _ = players
    a.put('/api/me/reviews/echoes-of-eden', json={'rating': .5}, headers=ha)
    b.put('/api/me/reviews/echoes-of-eden', json={'rating': 4.5, 'text': 'Bir inceleme'}, headers=hb)
    game = a.get('/api/games/echoes-of-eden').json()
    bins = {item['rating']: item['count'] for item in game['statistics']['ratingDistribution']}
    assert bins[.5] == bins[4.5] == 1 and sum(bins.values()) == game['ratingCount'] == 2
    assert game['rating'] == 2.5 and game['reviewCount'] == 1
    a.put('/api/me/reviews/echoes-of-eden', json={'rating': 5}, headers=ha)
    b.delete('/api/me/reviews/echoes-of-eden', headers=hb)
    game = a.get('/api/games/echoes-of-eden').json()
    assert sum(row['count'] for row in game['statistics']['ratingDistribution']) == 1
    assert game['statistics']['ratingDistribution'][-1] == {'rating': 5, 'count': 1}


def test_private_and_inactive_library_states_are_not_published(players):
    a, ha, b, hb, engine = players
    a.put('/api/me/library/echoes-of-eden', json={'status': 'playing'}, headers=ha)
    b.put('/api/me/library/echoes-of-eden', json={'status': 'completed'}, headers=hb)
    url = '/api/games/echoes-of-eden'
    assert a.get(url).json()['statistics']['libraryCount'] == 0
    a.put('/api/account/privacy', json={'isPublic': True, 'libraryIsPublic': True}, headers=ha)
    stats = b.get(url).json()['statistics']
    assert stats['libraryCount'] == 1 and stats['libraryStatuses']['playing'] == 1
    assert stats['libraryStatuses']['completed'] == 0
    with Session(engine) as db:
        profile = db.scalar(select(Profile).where(Profile.username == 'PersonalA'))
        db.get(User, profile.user_id).is_active = False
        db.commit()
    assert b.get(url).json()['statistics']['libraryCount'] == 0


def test_only_public_lists_are_counted_and_archiving_hides_shared_collections(players):
    a, ha, b, hb, engine = players
    for client, headers, is_public in [(a, ha, True), (b, hb, False)]:
        response = client.post('/api/me/lists', headers=headers, json={'title': 'Favoriler', 'isPublic': is_public, 'games': ['echoes-of-eden']})
        assert response.status_code == 201
    assert a.get('/api/games/echoes-of-eden').json()['statistics']['publicListCount'] == 1
    a.put('/api/me/library/echoes-of-eden', json={'status': 'playing'}, headers=ha)
    a.put('/api/account/privacy', json={'isPublic': True, 'libraryIsPublic': True}, headers=ha)
    with Session(engine) as db:
        db.scalar(select(Game).where(Game.slug == 'echoes-of-eden')).is_archived = True
        db.commit()
    stats = a.get('/api/games/echoes-of-eden').json()['statistics']
    assert stats['libraryCount'] == stats['publicListCount'] == 0
