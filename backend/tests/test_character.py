import pytest

from app.character import RatedGame, build_character


def game(slug, rating, *markers):
    return RatedGame(slug, slug, rating, markers)


@pytest.mark.parametrize('count', [0, 1, 2])
def test_no_character_before_three_distinct_ratings(count):
    result = build_character([game(str(index), 5, 'Rekabet') for index in range(count)])
    assert result.status == 'insufficient'
    assert result.rating_count == count
    assert result.preferences == []


def test_low_ratings_never_imply_liking_or_a_negative_personality():
    result = build_character([game('a', 1, 'Rekabet'), game('b', 2, 'Hikâye'), game('c', 3, 'Keşif')])
    assert result.status == 'ready' and result.liked_count == 0
    assert result.preferences == []
    assert 'Henüz 4–5 yıldız' in result.summary


def test_explicit_metadata_only_and_unknown_markers_are_not_invented():
    result = build_character([game('a', 5, 'Macera', 'Fantastik dünya'), game('b', 4, 'Uzay'), game('c', 3, 'Keşif')])
    assert result.preferences == []
    assert result.unmapped_liked_count == 2


def test_duplicate_tags_count_once_and_single_game_is_only_a_hint():
    result = build_character([game('a', 5, 'REKABET', 'Rekabet', 'PvP'), game('b', 4, 'Keşif'), game('c', 3, 'Rekabet')])
    preference = next(item for item in result.preferences if item.key == 'competition')
    assert preference.strength == 'hint'
    assert len(preference.evidence) == 1
    assert preference.evidence[0].slug == 'a'


def test_two_games_form_a_trend_weights_and_ties_are_stable():
    games = [game('b', 4, 'Keşif'), game('a', 4, 'Keşif'), game('c', 5, 'Rekabet')]
    result = build_character(games)
    assert [item.key for item in result.preferences] == ['exploration', 'competition']
    assert result.preferences[0].strength == 'trend'
    assert [item.slug for item in result.preferences[0].evidence] == ['a', 'b']
    assert result == build_character(list(reversed(games)))
    tied = build_character([game('a', 5, 'Rekabet', 'Keşif'), game('b', 2), game('c', 3)])
    assert [item.key for item in tied.preferences] == ['competition', 'exploration']


def test_five_stars_outweigh_four_and_new_ratings_recompute():
    result = build_character([game('a', 4, 'Rekabet'), game('b', 5, 'Hikâye'), game('c', 3)])
    assert result.preferences[0].key == 'story'
    result = build_character([game('a', 5, 'Rekabet'), game('b', 1, 'Hikâye'), game('c', 3)])
    assert [item.key for item in result.preferences] == ['competition']
