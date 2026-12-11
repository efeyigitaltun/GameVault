import re
import unicodedata

from sqlalchemy import func, or_


def search_key(value: str) -> str:
    decomposed = unicodedata.normalize('NFKD', value)
    return (
        ''.join(char for char in decomposed if not unicodedata.combining(char))
        .lower()
        .replace('ı', 'i')
    )


# Common series names that are not always their title's exact initials.
SERIES_ALIASES = {
    'gta': 'grand theft auto',
    'cod': 'call of duty',
    'nfs': 'need for speed',
    'tlou': 'the last of us',
    'lou': 'last of us',
    'gow': 'god of war',
    'rdr': 'red dead redemption',
    'ac': 'assassins creed',
    're': 'resident evil',
    'mgs': 'metal gear solid',
    'mgsv': 'metal gear solid 5',
    'dmc': 'devil may cry',
    'ff': 'final fantasy',
    'kh': 'kingdom hearts',
    'bg': 'baldurs gate',
    'er': 'elden ring',
    'hk': 'hollow knight',
    'mc': 'minecraft',
    'sv': 'stardew valley',
    'dc': 'dead cells',
    'sts': 'slay the spire',
    'tboi': 'binding of isaac',
    'pz': 'project zomboid',
    'l4d': 'left 4 dead',
    'l4d2': 'left 4 dead 2',
    'ds': 'dark souls',
    'dsr': 'dark souls remastered',
    'dsotfs': 'dark souls 2 scholar of the first sin',
    'poe': 'path of exile',
    'lol': 'league of legends',
    'wow': 'world of warcraft',
    'dota': 'dota',
    'cs': 'counter strike',
    'csgo': 'counter strike global offensive',
    'cs2': 'counter strike 2',
    'r6': 'rainbow six',
    'r6s': 'rainbow six siege',
    'bf': 'battlefield',
    'aoe': 'age of empires',
    'aom': 'age of mythology',
    'civ': 'civilization',
    'ck': 'crusader kings',
    'eu': 'europa universalis',
    'hoi': 'hearts of iron',
    'tes': 'the elder scrolls',
    'eso': 'elder scrolls online',
    'fo': 'fallout',
    'fh': 'forza horizon',
    'fm': 'forza motorsport',
    'dbd': 'dead by daylight',
    'drg': 'deep rock galactic',
    'ror': 'risk of rain',
    'ror2': 'risk of rain 2',
    'sot': 'sea of thieves',
    'sotr': 'shadow of the tomb raider',
    'rotr': 'rise of the tomb raider',
    'tr': 'tomb raider',
    'hzd': 'horizon zero dawn',
    'hfw': 'horizon forbidden west',
    'p5': 'persona 5',
    'p5r': 'persona 5 royal',
    'p4g': 'persona 4 golden',
    'p3r': 'persona 3 reload',
    'botw': 'breath of the wild',
    'totk': 'tears of the kingdom',
    'oot': 'ocarina of time',
    'kcd': 'kingdom come deliverance',
    'dos': 'divinity original sin',
    'dos2': 'divinity original sin 2',
    'ets': 'euro truck simulator',
    'ats': 'american truck simulator',
    'pubg': 'pubg',
    'eft': 'escape from tarkov',
    'ow': 'overwatch',
    'sc': 'starcraft',
    'sc2': 'starcraft 2',
    'wc': 'warcraft',
    'w40k': 'warhammer 40000',
}


def roman_number(number: int) -> str:
    result = ''
    for value, letters in (
        (50, 'l'),
        (40, 'xl'),
        (10, 'x'),
        (9, 'ix'),
        (5, 'v'),
        (4, 'iv'),
        (1, 'i'),
    ):
        count, number = divmod(number, value)
        result += letters * count
    return result


ROMAN_NUMBERS = {roman_number(number): str(number) for number in range(1, 51)}


def search_words(value: str) -> list[str]:
    # Apostrophes do not split names such as Baldur's or Assassin's.
    return re.findall(r'[a-z0-9]+', search_key(value).replace("'", '').replace('\u2019', ''))


def number_pattern(word: str) -> str:
    number = ROMAN_NUMBERS.get(word, word)
    if number.isdigit():
        variants = [re.escape(number)]
        if 1 <= int(number) <= 50:
            variants.append(roman_number(int(number)))
        return r'(?:(?:part|episode|chapter)\s+)?\m(?:' + '|'.join(variants) + r')\M'
    return re.escape(word)


def game_search(column, query: str):
    """One filter shared by catalog, library and admin; no stored-title rewrite needed."""
    words = search_words(query)
    literal = column.contains(search_key(query.strip()), autoescape=True)
    if not words or any(char in query for char in '%_+*$?[]\\^{}|='):
        return literal
    title = func.regexp_replace(
        func.replace(func.replace(column, "'", ''), '\u2019', ''), r'[^a-z0-9]+', ' ', 'g'
    )
    expanded = []
    for word in words:
        # Also accept attached sequel numbers: gta5, nfs2, cod4, bg3.
        match = re.fullmatch(r'([a-z]+)(\d+)', word)
        if word in SERIES_ALIASES:
            expanded.extend(search_words(SERIES_ALIASES[word]))
        elif match:
            expanded.extend(search_words(SERIES_ALIASES.get(match[1], match[1])))
            expanded.append(match[2])
        else:
            roman_alias = next(
                (
                    alias
                    for alias in sorted(SERIES_ALIASES, key=len, reverse=True)
                    if word.startswith(alias) and word[len(alias) :] in ROMAN_NUMBERS
                ),
                None,
            )
            if roman_alias:
                expanded.extend(search_words(SERIES_ALIASES[roman_alias]))
                expanded.append(word[len(roman_alias) :])
            else:
                expanded.append(word)
    pattern = r'\s+'.join(number_pattern(word) for word in expanded)
    matches = [title.op('~')(pattern)]
    # A literal substring would confuse "Hades 2" with "Hades 20".
    if not any(any(char.isdigit() for char in word) or word in ROMAN_NUMBERS for word in words):
        matches.append(literal)

    # Unlisted initials of three or more letters work too (e.g. "oatbf").
    first = re.fullmatch(r'([a-z]{3,8})(\d*)', words[0])
    if first and words[0] not in SERIES_ALIASES:
        initials = [r'\m' + letter + r'[a-z0-9]*' for letter in first[1]]
        acronym = r'\s+(?:(?:the|of|and|a|an)\s+)*'.join(initials)
        suffix = ([first[2]] if first[2] else []) + words[1:]
        if suffix:
            acronym += r'\s+' + r'\s+'.join(number_pattern(word) for word in suffix)
        matches.append(title.op('~')(acronym))
    return or_(*matches)
