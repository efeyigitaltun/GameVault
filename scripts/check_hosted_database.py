"""Read-only Neon connection probe. Never print credentials or raw exceptions."""

from pathlib import Path
import sys

from dotenv import dotenv_values
import certifi
import psycopg
from sqlalchemy.engine import make_url


def main():
    root = Path(__file__).resolve().parents[1]
    values = dotenv_values(root / '.env.hosting', interpolate=False)
    raw = (values.get('DATABASE_URL') or '').strip()
    if not raw:
        print('DATABASE_URL is empty. Save the connection in .env.hosting.')
        return 1
    try:
        url = make_url(raw)
        if (
            url.drivername not in ('postgres', 'postgresql', 'postgresql+psycopg')
            or not url.host
            or not url.host.endswith('.neon.tech')
            or not url.username
            or not url.password
            or not url.database
        ):
            print('The saved value is not a complete Neon PostgreSQL connection URL.')
            return 1
        if '-pooler.' in url.host:
            print('The connection is pooled. Select a direct connection in Neon Connect.')
            return 1
        if url.query.get('sslmode') not in ('require', 'verify-ca', 'verify-full'):
            print('The saved connection must include sslmode=require or verify-full.')
            return 1
        # Test the stronger certificate/hostname verification in memory. Do not
        # change the saved URL or apply application migrations.
        secure = url.set(drivername='postgresql').update_query_dict({'sslmode': 'verify-full'})
        with psycopg.connect(
            secure.render_as_string(hide_password=False),
            connect_timeout=12,
            sslrootcert=certifi.where(),
            options='-c default_transaction_read_only=on -c statement_timeout=10000',
        ) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT current_setting('server_version_num'), current_setting('transaction_read_only')"
                )
                version, read_only = cursor.fetchone()
                if read_only != 'on' or not connection.pgconn.ssl_in_use:
                    raise ValueError('Unexpected connection mode.')
                cursor.execute(
                    "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"
                )
                tables = cursor.fetchone()[0]
                cursor.execute("SELECT to_regclass('public.alembic_version') IS NOT NULL")
                has_migrations = cursor.fetchone()[0]
        print('Neon connection: successful; certificate and hostname verified (verify-full).')
        print('Read-only connection: confirmed; no migrations or data changes made.')
        print('PostgreSQL major version:', int(version) // 10000)
        print('Public table count:', tables)
        print('Application migration table present:', bool(has_migrations))
        return 0
    except Exception as error:
        detail = str(error).lower()
        categories = [
            ('root certificate file', 'TLS root certificate store is not configured'),
            ('certificate verify failed', 'TLS certificate verification failed'),
            ('could not translate host name', 'DNS lookup failed'),
            ('password authentication failed', 'Database credentials were rejected'),
            ('connection timeout', 'Connection timed out'),
            ('timeout expired', 'Connection timed out'),
            ('channel binding', 'Channel binding could not be confirmed'),
        ]
        reason = next(
            (safe for needle, safe in categories if needle in detail), 'Connection did not complete'
        )
        print(
            f'Neon connection check failed ({type(error).__name__}): {reason}. Private details omitted.'
        )
        return 1


if __name__ == '__main__':
    sys.exit(main())
