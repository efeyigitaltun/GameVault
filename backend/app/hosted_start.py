"""Migrate then start a single hosted instance, without seeding or admin grants."""

import os
import re
from ipaddress import ip_network
from pathlib import Path
from urllib.parse import urlsplit

from alembic import command
from alembic.config import Config
from sqlalchemy import text
import uvicorn

from app.config import get_settings
from app.database import get_engine
from app.hosted_web import create_hosted_app


def configure_hosted_origin(environment):
    public = environment.get('PUBLIC_APP_URL', '').strip()
    if not public and environment.get('RENDER') == 'true':
        external = environment.get('RENDER_EXTERNAL_URL', '').strip()
        parsed = urlsplit(external)
        if (
            parsed.scheme != 'https'
            or not re.fullmatch(r'[a-z0-9][a-z0-9-]*\.onrender\.com', parsed.netloc)
            or parsed.path not in ('', '/')
            or parsed.query
            or parsed.fragment
        ):
            raise ValueError('Render did not provide a valid HTTPS service origin.')
        public = external.rstrip('/')
        environment['PUBLIC_APP_URL'] = public
    if public and not environment.get('AUTH_ALLOWED_ORIGINS', '').strip():
        environment['AUTH_ALLOWED_ORIGINS'] = public


def trusted_proxies(value):
    entries = [item.strip() for item in value.split(',') if item.strip()]
    for entry in entries:
        # Never accept a wildcard or an all-address network from copied recipes.
        if entry == '*' or ip_network(entry, strict=False).prefixlen == 0:
            raise ValueError('Configure only the actual proxy IPs or networks.')
    return ','.join(entries)


def main():
    try:
        configure_hosted_origin(os.environ)
        get_settings.cache_clear()
        get_settings()
        proxies = trusted_proxies(os.environ.get('HOSTED_TRUSTED_PROXIES', ''))
        render_edge = os.environ.get('RENDER') == 'true'
        port = int(os.environ.get('PORT', '10000'))
        if not 1 <= port <= 65535:
            raise ValueError('Invalid port.')
        application = create_hosted_app(
            Path(__file__).resolve().parents[2] / 'frontend-dist', render_edge=render_edge
        )
        config = Config(str(Path(__file__).resolve().parents[1] / 'alembic.ini'))
        with get_engine().begin() as connection:
            # Serialise overlapping starts on the same PostgreSQL database.
            connection.execute(text("SET LOCAL lock_timeout = '30s'"))
            connection.execute(text('SELECT pg_advisory_xact_lock(4675158)'))
            config.attributes['connection'] = connection
            command.upgrade(config, 'head')
    except Exception as error:
        print(
            f'Hosted startup could not complete ({type(error).__name__}). Check private settings/database.',
            flush=True,
        )
        return 1
    # The platform terminates HTTPS; auth uses the fixed PUBLIC_APP_URL. No raw
    # access log is emitted here, including OAuth callback query parameters.
    # On Render our middleware must see the original socket peer, before any
    # forwarded-header processing. Other hosts retain their explicit proxy list.
    uvicorn.run(
        application,
        host='0.0.0.0',
        port=port,
        proxy_headers=bool(proxies) and not render_edge,
        forwarded_allow_ips=proxies,
        access_log=False,
    )
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
