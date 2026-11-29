"""Migrate then start a single hosted instance, without seeding or admin grants."""
import os
from ipaddress import ip_network
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import text
import uvicorn

from app.config import get_settings
from app.database import get_engine
from app.hosted_web import create_hosted_app


def trusted_proxies(value):
    entries = [item.strip() for item in value.split(',') if item.strip()]
    for entry in entries:
        # Never accept a wildcard or an all-address network from copied recipes.
        if entry == '*' or ip_network(entry, strict=False).prefixlen == 0:
            raise ValueError('Configure only the actual proxy IPs or networks.')
    return ','.join(entries)


def main():
    try:
        get_settings()
        proxies = trusted_proxies(os.environ.get('HOSTED_TRUSTED_PROXIES', ''))
        port = int(os.environ.get('PORT', '10000'))
        if not 1 <= port <= 65535:
            raise ValueError('Invalid port.')
        application = create_hosted_app(Path(__file__).resolve().parents[2] / 'frontend-dist')
        config = Config(str(Path(__file__).resolve().parents[1] / 'alembic.ini'))
        with get_engine().begin() as connection:
            # Serialise overlapping starts on the same PostgreSQL database.
            connection.execute(text("SET LOCAL lock_timeout = '30s'"))
            connection.execute(text('SELECT pg_advisory_xact_lock(4675158)'))
            config.attributes['connection'] = connection
            command.upgrade(config, 'head')
    except Exception as error:
        print(f'Hosted startup could not complete ({type(error).__name__}). Check private settings/database.', flush=True)
        return 1
    # The platform terminates HTTPS; auth uses the fixed PUBLIC_APP_URL. No raw
    # access log is emitted here, including OAuth callback query parameters.
    uvicorn.run(application, host='0.0.0.0', port=port, proxy_headers=bool(proxies), forwarded_allow_ips=proxies, access_log=False)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
