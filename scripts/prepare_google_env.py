"""Prepare empty Google OAuth fields without exposing or replacing local secrets."""

from pathlib import Path

destination = Path(__file__).resolve().parents[1] / '.env'
contents = destination.read_text(encoding='utf-8-sig')
keys = {
    line.split('=', 1)[0].strip()
    for line in contents.splitlines()
    if '=' in line and not line.lstrip().startswith('#')
}
missing = [f'{key}=' for key in ('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET') if key not in keys]
if missing:
    with destination.open('a', encoding='utf-8') as output:
        output.write(
            '\n# Google OAuth web application (backend only)\n' + '\n'.join(missing) + '\n'
        )
print('Google fields prepared. Existing settings preserved; no secrets displayed.')
