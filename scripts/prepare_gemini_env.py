"""Add empty Gemini settings without displaying or overwriting existing secrets."""

from pathlib import Path

destination = Path(__file__).resolve().parents[1] / '.env'
contents = destination.read_text(encoding='utf-8-sig')
keys = {
    line.split('=', 1)[0].strip()
    for line in contents.splitlines()
    if '=' in line and not line.lstrip().startswith('#')
}
missing = []
if 'GEMINI_API_KEY' not in keys:
    missing.append('GEMINI_API_KEY=')
if 'GEMINI_MODEL' not in keys:
    missing.append('GEMINI_MODEL=gemini-3.5-flash-lite')
if missing:
    with destination.open('a', encoding='utf-8') as output:
        output.write(
            '\n# Gemini (server only; never use VITE_ for this key)\n' + '\n'.join(missing) + '\n'
        )
print('Gemini settings prepared. Existing values were preserved; no secrets displayed.')
