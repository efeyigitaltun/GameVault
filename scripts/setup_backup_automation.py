"""Stage local recovery keys and a dedicated least-privilege Neon backup login."""

import argparse
import json
from pathlib import Path
import secrets

import certifi
from dotenv import dotenv_values
import psycopg
from psycopg import sql
from sqlalchemy.engine import make_url

from backup_encryption import prepare_keys, PRIVATE_KEY, private_write
from database_backup import ROOT

ROLE = 'gamevault_backup_reader'
SETTINGS = ROOT / '.env.backup-automation'
SETUP_DIRECTORY = ROOT / 'work/backup-setup'


def connect(url, *, readonly=False):
    return psycopg.connect(
        url.set(drivername='postgresql').render_as_string(hide_password=False),
        sslrootcert=certifi.where(),
        connect_timeout=15,
        options='-c statement_timeout=15000'
        + (' -c default_transaction_read_only=on' if readonly else ''),
    )


def prepare():
    private, public = prepare_keys()
    local = dotenv_values(ROOT / '.env.hosting', interpolate=False)
    owner = make_url(local['DATABASE_URL']).update_query_dict(
        {'sslmode': 'verify-full', 'channel_binding': 'require'}
    )
    if not owner.host or not owner.host.endswith('.neon.tech') or '-pooler.' in owner.host:
        raise ValueError('A direct Neon owner connection is required.')
    recipient = public.read_text(encoding='utf-8').strip()
    if SETTINGS.exists():
        values = dotenv_values(SETTINGS, interpolate=False)
        candidate = make_url(values['NEON_BACKUP_DATABASE_URL'])
        if (
            candidate.host != owner.host
            or candidate.database != owner.database
            or candidate.username != ROLE
            or values.get('BACKUP_AGE_RECIPIENT') != recipient
        ):
            raise ValueError(
                'Existing automation settings differ; do not overwrite credentials or recovery identity.'
            )
    else:
        candidate = owner.set(
            username=ROLE, password=secrets.token_urlsafe(40), drivername='postgresql'
        )
        values = {
            'NEON_BACKUP_DATABASE_URL': candidate.render_as_string(hide_password=False),
            'BACKUP_AGE_RECIPIENT': recipient,
        }
        private_write(
            SETTINGS,
            '\n'.join(f'{key}={json.dumps(value)}' for key, value in values.items()) + '\n',
        )
    return owner, candidate, recipient


def validate_reader(url):
    with connect(url, readonly=True) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                'SELECT rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls FROM pg_roles WHERE rolname=current_user'
            )
            if any(cursor.fetchone()):
                raise ValueError('Backup login has excessive administrative privileges.')
            cursor.execute(
                'SELECT EXISTS (SELECT 1 FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=current_user))'
            )
            if cursor.fetchone()[0]:
                raise ValueError('Backup login must not inherit or switch into another role.')
            cursor.execute(
                "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"
            )
            tables = {row[0] for row in cursor.fetchall()}
            if not {'users', 'profiles', 'games', 'reviews', 'alembic_version'} <= tables:
                raise ValueError('Expected application tables are not visible to the backup login.')
            cursor.execute(
                "SELECT bool_and(has_table_privilege(current_user, c.oid, 'SELECT')), "
                "bool_or(has_table_privilege(current_user, c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')) "
                "FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r'"
            )
            selected, writable = cursor.fetchone()
            if selected is not True or writable:
                raise ValueError('Expected SELECT-only privileges on application tables.')
            cursor.execute(
                "SELECT has_schema_privilege(current_user, 'public', 'CREATE'), has_database_privilege(current_user, current_database(), 'CREATE')"
            )
            if any(cursor.fetchone()):
                raise ValueError('Backup login must not create permanent schema/database objects.')


def apply_reader(owner, reader):
    with connect(owner) as connection:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1 FROM pg_roles WHERE rolname=%s', (ROLE,))
            exists = cursor.fetchone() is not None
            if exists:
                # Only reuse an existing login if our staged credential works and
                # its permissions are already restricted. Never reset a role password.
                validate_reader(reader)
                return
            cursor.execute(
                sql.SQL(
                    'CREATE ROLE {} WITH LOGIN PASSWORD {} NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS'
                ).format(sql.Identifier(ROLE), sql.Literal(reader.password))
            )
            cursor.execute(
                sql.SQL('GRANT CONNECT ON DATABASE {} TO {}').format(
                    sql.Identifier(owner.database), sql.Identifier(ROLE)
                )
            )
            cursor.execute(
                sql.SQL('GRANT USAGE ON SCHEMA public TO {}').format(sql.Identifier(ROLE))
            )
            cursor.execute(
                sql.SQL('GRANT SELECT ON ALL TABLES IN SCHEMA public TO {}').format(
                    sql.Identifier(ROLE)
                )
            )
            cursor.execute(
                sql.SQL('GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO {}').format(
                    sql.Identifier(ROLE)
                )
            )
            cursor.execute(
                sql.SQL(
                    'ALTER DEFAULT PRIVILEGES FOR ROLE {} IN SCHEMA public GRANT SELECT ON TABLES TO {}'
                ).format(sql.Identifier(owner.username), sql.Identifier(ROLE))
            )
            cursor.execute(
                sql.SQL(
                    'ALTER DEFAULT PRIVILEGES FOR ROLE {} IN SCHEMA public GRANT SELECT ON SEQUENCES TO {}'
                ).format(sql.Identifier(owner.username), sql.Identifier(ROLE))
            )
            cursor.execute(
                sql.SQL('ALTER ROLE {} SET default_transaction_read_only=on').format(
                    sql.Identifier(ROLE)
                )
            )
    validate_reader(reader)


def export_setup(reader, recipient):
    SETUP_DIRECTORY.mkdir(parents=True, exist_ok=True)
    for name, value in {
        'NEON_BACKUP_DATABASE_URL.txt': reader.render_as_string(hide_password=False),
        'BACKUP_AGE_RECIPIENT.txt': recipient,
    }.items():
        target = SETUP_DIRECTORY / name
        if target.exists():
            if target.read_text(encoding='utf-8').strip() != value:
                raise ValueError('Existing setup file differs; nothing overwritten.')
        else:
            private_write(target, value + '\n')


def main():
    parser = argparse.ArgumentParser(
        description='Otomatik yedek için yerel anahtar ve Neon salt okunur hesabı hazırla.'
    )
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    try:
        owner, reader, recipient = prepare()
        if args.apply:
            apply_reader(owner, reader)
            export_setup(reader, recipient)
            print(
                'Dedicated Neon backup login verified: SELECT-only, no administrative/create/write privileges.'
            )
            print('GitHub setup files ready in work/backup-setup; values were not printed.')
        else:
            print(
                'Local recovery identity and candidate settings staged; no Neon permissions changed.'
            )
        print('Recovery identity stays outside the project/OneDrive:', PRIVATE_KEY.parent)
    except Exception as error:
        print(
            f'Backup setup stopped ({type(error).__name__}); credentials and SQL were not printed.'
        )
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
