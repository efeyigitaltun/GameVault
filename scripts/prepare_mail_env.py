"""Add local Mailpit settings without displaying or changing existing secrets."""

from pathlib import Path

destination = Path(__file__).resolve().parents[1] / '.env'
contents = destination.read_text(encoding='utf-8-sig')
keys = {
    line.split('=', 1)[0].strip()
    for line in contents.splitlines()
    if '=' in line and not line.lstrip().startswith('#')
}
defaults = {
    'PUBLIC_APP_URL': 'http://127.0.0.1:5173',
    'MAIL_HOST': '127.0.0.1',
    'MAIL_PORT': '1025',
    'MAIL_FROM': 'noreply@gamevault.example.com',
    'MAIL_SECURITY': 'none',
    'MAIL_USERNAME': '',
    'MAIL_PASSWORD': '',
}
missing = [f'{key}={value}' for key, value in defaults.items() if key not in keys]
if missing:
    with destination.open('a', encoding='utf-8') as output:
        output.write('\n# Local test email (Mailpit)\n' + '\n'.join(missing) + '\n')
print('Mail settings prepared. Existing values preserved; no secrets displayed.')
