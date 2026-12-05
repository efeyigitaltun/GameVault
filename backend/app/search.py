import unicodedata


def search_key(value: str) -> str:
    decomposed = unicodedata.normalize('NFKD', value)
    return (
        ''.join(char for char in decomposed if not unicodedata.combining(char))
        .lower()
        .replace('ı', 'i')
    )
