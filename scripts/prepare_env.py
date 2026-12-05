"""Create local development settings without changing existing settings."""

from pathlib import Path
import secrets


def main() -> None:
    destination = Path(__file__).resolve().parents[1] / '.env'
    if destination.exists():
        print('Existing .env kept unchanged.')
        return
    with destination.open('x', encoding='utf-8') as output:
        output.write(
            'POSTGRES_USER=gamevault\n'
            f'POSTGRES_PASSWORD={secrets.token_urlsafe(32)}\n'
            'POSTGRES_DB=gamevault\n'
            'POSTGRES_HOST=127.0.0.1\n'
            'POSTGRES_PORT=5433\n'
        )
    print('Local .env created. Its contents are excluded from Git.')


if __name__ == '__main__':
    main()
