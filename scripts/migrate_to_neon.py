"""Copy an existing local backup to an EMPTY Neon database, only with --apply.

Restore is one transaction, with no DROP/clean on Neon. Credentials are passed in
the Docker client's environment, never command arguments or logged output.
"""

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import uuid

import certifi
from dotenv import dotenv_values
import psycopg
from psycopg import sql
from sqlalchemy.engine import make_url

from database_backup import ROOT, compose_command, pg

TRANSIENT = {
    'auth_sessions',
    'auth_throttles',
    'password_reset_tokens',
    'email_verification_tokens',
    'google_login_states',
}


class TargetNotEmptyError(ValueError):
    pass


def inventory(url, *, empty_transient=False, remote=False):
    kwargs = {
        'connect_timeout': 15,
        'options': '-c default_transaction_read_only=on -c statement_timeout=30000 -c timezone=UTC',
    }
    if remote:
        kwargs['sslrootcert'] = certifi.where()
    result = {'tables': {}, 'sequences': {}}
    with psycopg.connect(
        url.set(drivername='postgresql').render_as_string(hide_password=False), **kwargs
    ) as connection:
        if remote and not connection.pgconn.ssl_in_use:
            raise ValueError('Encrypted connection required.')
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name"
            )
            tables = [row[0] for row in cursor.fetchall()]
            for table in tables:
                digest = hashlib.sha256()
                count = 0
                if not (empty_transient and table in TRANSIENT):
                    cursor.execute(
                        sql.SQL(
                            'SELECT row_to_json(t)::text FROM {} t ORDER BY row_to_json(t)::text COLLATE "C"'
                        ).format(sql.Identifier('public', table))
                    )
                    for (row,) in cursor:
                        value = row.encode('utf-8')
                        digest.update(len(value).to_bytes(8, 'big'))
                        digest.update(value)
                        count += 1
                result['tables'][table] = {'rows': count, 'sha256': digest.hexdigest()}
            cursor.execute(
                "SELECT sequence_name FROM information_schema.sequences WHERE sequence_schema='public' ORDER BY sequence_name"
            )
            sequences = [row[0] for row in cursor.fetchall()]
            for sequence in sequences:
                cursor.execute(
                    sql.SQL('SELECT last_value, is_called FROM {}').format(
                        sql.Identifier('public', sequence)
                    )
                )
                result['sequences'][sequence] = list(cursor.fetchone())
    return result


def require_empty(state):
    # Even an existing empty application table means this is not a fresh target.
    if state['tables'] or state['sequences']:
        raise TargetNotEmptyError('Target database is not empty; refusing to import.')


def filtered_toc(content):
    omitted = re.compile(
        r'^\d+; \d+ \d+ (?:SCHEMA - public(?:\s|$)|COMMENT - SCHEMA public(?:\s|$)|ACL - SCHEMA public(?:\s|$))'
    )
    lines = content.decode('utf-8').splitlines()
    return ('\n'.join(line for line in lines if not omitted.match(line)) + '\n').encode('utf-8')


def run_transfer(archive, *, apply=False):
    archive = Path(archive).resolve()
    if archive.parent != (ROOT / 'work/backups').resolve() or not archive.is_file():
        raise ValueError('Use an existing private archive inside work/backups.')
    private = dotenv_values(ROOT / '.env.hosting', interpolate=False)
    target = make_url((private.get('DATABASE_URL') or '').strip())
    if (
        target.drivername not in ('postgres', 'postgresql', 'postgresql+psycopg')
        or not target.host
        or not target.host.endswith('.neon.tech')
        or '-pooler.' in target.host
        or not target.username
        or not target.password
        or not target.database
    ):
        raise ValueError('A complete direct Neon connection is required.')
    # Only connection options issued by Neon are relevant; do not accept host
    # overrides or caller-supplied session options in this transfer utility.
    if set(target.query) - {'sslmode', 'channel_binding'}:
        raise ValueError('Unexpected target connection options.')
    target = target.set(
        drivername='postgresql',
        query={
            'sslmode': 'verify-full',
            'channel_binding': target.query.get('channel_binding', 'require'),
        },
    )
    require_empty(inventory(target, remote=True))

    local = dotenv_values(ROOT / '.env', interpolate=False)
    from sqlalchemy import URL

    source = URL.create(
        'postgresql',
        username=local.get('POSTGRES_USER', 'gamevault'),
        password=local['POSTGRES_PASSWORD'],
        host='127.0.0.1',
        port=int(local.get('POSTGRES_PORT', '5433')),
        database=local.get('POSTGRES_DB', 'gamevault'),
    )
    base = compose_command(ROOT / 'compose.yaml', ROOT / '.env')
    token = uuid.uuid4().hex
    clone = 'neon_transfer_' + token
    rehearsal = 'neon_rehearsal_' + token
    created = []
    cert_path = f'/tmp/gamevault-neon-{token}.crt'
    toc_path = f'/tmp/gamevault-neon-{token}.list'
    prepared = ROOT / 'work/backups' / f'neon-prepared-{token}.dump'
    manifest = prepared.with_suffix('.manifest.json')

    def execute(script, *args, input=None, stdin=None, environment=None, stdout=subprocess.PIPE):
        forwarded = []
        if environment:
            for key in environment:
                forwarded.extend(['-e', key])
        result = subprocess.run(
            [*base, 'exec', '-T', *forwarded, 'db', 'sh', '-c', script, 'neon-transfer', *args],
            cwd=ROOT,
            env={**os.environ, **(environment or {})},
            input=input,
            stdin=stdin,
            stdout=stdout,
            stderr=subprocess.PIPE,
        )
        if result.returncode:
            raise RuntimeError('Transfer container command failed; private output was not printed.')
        return result.stdout

    def restore(database_url, remote):
        environment = {
            'PGHOST': database_url.host,
            'PGPORT': str(database_url.port or 5432),
            'PGUSER': database_url.username,
            'PGPASSWORD': database_url.password,
            'PGDATABASE': database_url.database,
            'PGSSLMODE': 'verify-full' if remote else 'disable',
            'PGSSLROOTCERT': cert_path,
            'PGCHANNELBINDING': 'require' if remote else 'prefer',
            'PGCONNECT_TIMEOUT': '15',
        }
        with prepared.open('rb') as stream:
            execute(
                'exec pg_restore --exit-on-error --single-transaction --no-owner --no-privileges --use-list "$1" --dbname "$PGDATABASE"',
                toc_path,
                stdin=stream,
                environment=environment,
            )

    try:
        # The source archive remains untouched. Only this invocation's fresh
        # disposable databases may have their default schema removed.
        for name in (clone, rehearsal):
            pg(base, 'exec createdb -U "$POSTGRES_USER" "$1"', name)
            created.append(name)
        pg(
            base,
            'exec psql -U "$POSTGRES_USER" -d "$1" -v ON_ERROR_STOP=1 -c "DROP SCHEMA public"',
            clone,
        )
        with archive.open('rb') as stream:
            pg(
                base,
                'exec pg_restore -U "$POSTGRES_USER" --exit-on-error --no-owner --no-privileges -d "$1"',
                clone,
                stdin=stream,
            )
        expected = inventory(source.set(database=clone), empty_transient=True)
        excluded = ' '.join('--exclude-table-data=public.' + name for name in sorted(TRANSIENT))
        # Exclusions are fixed table names, never user input. No source rows are deleted.
        descriptor = os.open(prepared, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(descriptor, 'wb') as output:
            pg(
                base,
                'exec pg_dump -U "$POSTGRES_USER" -d "$1" --schema=public -Fc ' + excluded,
                clone,
                stdout=output,
            )
        with prepared.open('rb') as stream:
            toc = pg(base, 'exec pg_restore --list', stdin=stream)
        execute('umask 077; cat > "$1"', cert_path, input=Path(certifi.where()).read_bytes())
        execute('umask 077; cat > "$1"', toc_path, input=filtered_toc(toc))
        restore(source.set(host='127.0.0.1', port=5432, database=rehearsal), remote=False)
        if inventory(source.set(database=rehearsal)) != expected:
            raise ValueError('Local rehearsal data or sequence comparison failed.')
        print(
            'Local rehearsal passed: every table fingerprint and sequence matches; transient credentials excluded.',
            flush=True,
        )
        report = {
            'created_at': datetime.now(timezone.utc).isoformat(),
            'source_archive': archive.name,
            'prepared_archive': prepared.name,
            'expected': expected,
            'remote_import_committed': False,
            'remote_applied': False,
        }
        manifest.write_text(json.dumps(report, indent=2), encoding='utf-8')
        if apply:
            # Recheck immediately before the atomic import. No --clean or DROP
            # is ever sent to Neon; conflicts fail the entire transaction.
            require_empty(inventory(target, remote=True))
            restore(target, remote=True)
            report['remote_import_committed'] = True
            manifest.write_text(json.dumps(report, indent=2), encoding='utf-8')
            if inventory(target, remote=True) != expected:
                raise ValueError(
                    'Remote comparison failed. Stop and inspect; do not automatically retry.'
                )
            report['remote_applied'] = True
            manifest.write_text(json.dumps(report, indent=2), encoding='utf-8')
            print('Neon import and all table/sequence comparisons passed.', flush=True)
        else:
            print(
                'Preparation only: no remote writes made. Use --apply only for the authorised empty target.',
                flush=True,
            )
        for table in ('users', 'games', 'user_library', 'reviews', 'character_ai_results'):
            print(f'{table}: {expected["tables"].get(table, {}).get("rows", 0)}')
        print('Private prepared archive and manifest:', prepared.name, manifest.name)
    finally:
        for name in reversed(created):
            if not re.fullmatch(r'neon_(transfer|rehearsal)_[a-f0-9]{32}', name):
                raise ValueError('Unexpected temporary database name.')
            pg(base, 'exec dropdb -U "$POSTGRES_USER" "$1"', name)
        if re.fullmatch(
            r'/tmp/gamevault-neon-[a-f0-9]{32}\.(crt|list)', cert_path
        ) and re.fullmatch(r'/tmp/gamevault-neon-[a-f0-9]{32}\.(crt|list)', toc_path):
            execute('rm -f -- "$1" "$2"', cert_path, toc_path)


def main():
    parser = argparse.ArgumentParser(
        description='Prepare and optionally import an existing backup into an empty Neon database.'
    )
    parser.add_argument('archive', type=Path)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    try:
        run_transfer(args.archive, apply=args.apply)
    except Exception as error:
        print(
            f'Transfer stopped ({type(error).__name__}); secrets and raw provider output were not printed. Do not retry an applied import blindly.'
        )
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
