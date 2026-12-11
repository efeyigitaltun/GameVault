import pytest
from sqlalchemy import create_engine, literal, select

from app.config import get_settings
from app.search import game_search, search_key


@pytest.fixture(scope='module')
def search_connection():
    # Only SELECT expressions: no catalog rows or test schemas are written.
    engine = create_engine(get_settings().database_url)
    with engine.connect().execution_options(postgresql_readonly=True) as connection:
        with connection.begin():
            yield connection
    engine.dispose()


@pytest.mark.parametrize(('query', 'title'), [
    ('hades 2', 'Hades II'),
    ('hades2', 'Hades II'),
    ('hades ii', 'Hades 2'),
    ('GTA', 'Grand Theft Auto VI'),
    ('gta 6', 'Grand Theft Auto VI'),
    ('gta5', 'Grand Theft Auto V'),
    ('gtavi', 'Grand Theft Auto VI'),
    ('cod', 'Call of Duty: Modern Warfare'),
    ('cod4', 'Call of Duty 4: Modern Warfare'),
    ('nfs', 'Need for Speed Unbound'),
    ('tlou', 'The Last of Us Part I'),
    ('tlou 2', 'The Last of Us Part II'),
    ('tlou2', 'The Last of Us Part II Remastered'),
    ('gow', 'God of War'),
    ('gow ragnarok', 'God of War Ragnarök'),
    ('rdr2', 'Red Dead Redemption 2'),
    ('ac unity', "Assassin's Creed Unity"),
    ('ac 3', 'Assassin’s Creed III Remastered'),
    ('bg3', "Baldur's Gate 3"),
    ('mgs5', 'Metal Gear Solid V: The Phantom Pain'),
    ('mgsv', 'Metal Gear Solid V: The Phantom Pain'),
    ('ff14', 'Final Fantasy XIV Online'),
    ('ff xvi', 'Final Fantasy 16'),
    ('ff 40', 'Final Fantasy XL'),
    ('dmc5', 'Devil May Cry 5'),
    ('poe2', 'Path of Exile 2'),
    ('lol', 'League of Legends'),
    ('r6s', "Tom Clancy's Rainbow Six Siege"),
    ('cs2', 'Counter-Strike 2'),
    ('csgo', 'Counter-Strike: Global Offensive'),
    ('aoe4', 'Age of Empires IV: Anniversary Edition'),
    ('civ6', "Sid Meier's Civilization VI"),
    ('ck3', 'Crusader Kings III'),
    ('tes5', 'The Elder Scrolls V: Skyrim'),
    ('p5r', 'Persona 5 Royal'),
    ('hzd', 'Horizon Zero Dawn Remastered'),
    ('kcd2', 'Kingdom Come: Deliverance II'),
    ('ets2', 'Euro Truck Simulator 2'),
    ('drg', 'Deep Rock Galactic: Survivor'),
    ('hk silksong', 'Hollow Knight: Silksong'),
    ('er', 'Elden Ring'),
    ('mc', 'Minecraft Dungeons'),
    ('l4d2', 'Left 4 Dead 2'),
    ('oatbf', 'Ori and the Blind Forest'),
    ('ootp', 'Out of the Park Baseball 26'),
    ('master chief', 'Halo: The Master Chief Collection'),
    ('SİGNAL', 'Last Signal'),
    ('  GOD   OF  WAR ', 'God of War'),
])
def test_search_matches_aliases_and_number_formats(search_connection, query, title):
    assert search_connection.scalar(select(game_search(literal(search_key(title)), query)))


@pytest.mark.parametrize(('query', 'title'), [
    ('hades 2', 'Hades'),
    ('hades 2', 'Hades III'),
    ('hades 2', 'Hades 20'),
    ('hades2', 'Hades 20'),
    ('ff 1', 'Final Fantasy XIV'),
    ('ff 2', 'Final Fantasy XII'),
    ('gta 5', 'Grand Theft Auto VI'),
    ('gta 6', 'Grand Theft Auto IV'),
    ('cod4', 'Call of Duty 40'),
    ('tlou2', 'The Last of Us Part I'),
    ('%', 'Hades II'),
    ('_', 'Hades II'),
    ("' OR 1=1 --", 'Hades II'),
    ('(a+)+$', 'Hades II'),
])
def test_search_rejects_other_sequels_and_literal_wildcards(search_connection, query, title):
    assert not search_connection.scalar(select(game_search(literal(search_key(title)), query)))


def test_stored_search_keys_and_name_sorting_are_unchanged():
    assert search_key('Hades II') == 'hades ii'
    assert search_key('İz Sürücü') == 'iz surucu'
