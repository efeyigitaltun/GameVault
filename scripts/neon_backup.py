"""Private read-only Neon backup, optionally restored into a fresh LOCAL database."""

import argparse
from datetime import datetime, timezone
import hashlib
import os
from pathlib import Path
import re
import subprocess
import tempfile
import uuid

import certifi
from dotenv import dotenv_values
from sqlalchemy.engine import make_url

from database_backup import ROOT, compose_command, pg, restore_check


class BackupCommandError(RuntimeError):
    def __init__(self, stage, reason):
        self.stage = stage
        self.reason = reason
        super().__init__('Backup command did not complete.')


def connection_environment(value, certificate):
    url = make_url(value)
    if (
        url.drivername not in ('postgres', 'postgresql', 'postgresql+psycopg')
        or not url.host
        or not url.host.endswith('.neon.tech')
        or '-pooler.' in url.host
        or not url.username
        or not url.password
        or not url.database
        or set(url.query) - {'sslmode', 'channel_binding'}
    ):
        raise ValueError('Use a direct Neon PostgreSQL connection in the private settings file.')
    return {
        'PGHOST': url.host,
        'PGPORT': str(url.port or 5432),
        'PGUSER': url.username,
        'PGPASSWORD': url.password,
        'PGDATABASE': url.database,
        'PGSSLMODE': 'verify-full',
        'PGSSLROOTCERT': certificate,
        'PGCHANNELBINDING': 'require',
        'PGCONNECT_TIMEOUT': '15',
        'PGOPTIONS': '-c default_transaction_read_only=on',
    }


def portable_schema(schema):
    # Neon attaches an internal attribute version to columns. Remove only that
    # exact schema statement; table definitions and all data stay untouched.
    identifier = r'(?:"(?:[^"]|"")*"|[A-Za-z_][A-Za-z0-9_$]*)'
    version = re.compile(
        r'ALTER TABLE ONLY public\.'
        + identifier
        + r' ALTER COLUMN '
        + identifier
        + r' SET \(pg_attver=[0-9]+\);(?:\r?\n)?'
    )
    lines = [line for line in schema.splitlines(keepends=True) if not version.fullmatch(line)]
    cleaned = ''.join(lines)
    if 'pg_attver' in cleaned:
        raise ValueError('Unexpected Neon metadata format; schema was not restored.')
    return cleaned


def make_portable(base, archive):
    database = 'neon_backupcheck_' + uuid.uuid4().hex
    created = False
    destination = archive.with_suffix('.portable.dump')
    descriptor, filename = tempfile.mkstemp(
        prefix='portable-', suffix='.partial', dir=archive.parent
    )
    pending = Path(filename)
    try:
        with os.fdopen(descriptor, 'wb') as output:
            pg(base, 'exec createdb -U "$POSTGRES_USER" "$1"', database)
            created = True
            pg(
                base,
                'exec psql -U "$POSTGRES_USER" -d "$1" -v ON_ERROR_STOP=1 -c "DROP SCHEMA public"',
                database,
            )
            with archive.open('rb') as source:
                schema = pg(
                    base,
                    'exec pg_restore --section=pre-data --no-owner --no-privileges --file=-',
                    stdin=source,
                )
            clean_schema = portable_schema(schema.decode('utf-8')).encode('utf-8')
            # A private temporary file supplies stdin without placing schema or
            # credentials in a command argument or printing it to a terminal.
            with tempfile.TemporaryFile() as source:
                source.write(clean_schema)
                source.seek(0)
                pg(
                    base,
                    'exec psql -U "$POSTGRES_USER" -d "$1" --single-transaction -v ON_ERROR_STOP=1',
                    database,
                    stdin=source,
                )
            for section in ('data', 'post-data'):
                with archive.open('rb') as source:
                    pg(
                        base,
                        'exec pg_restore -U "$POSTGRES_USER" --exit-on-error --no-owner --no-privileges --section="$2" -d "$1"',
                        database,
                        section,
                        stdin=source,
                    )
            pg(
                base,
                'exec pg_dump -U "$POSTGRES_USER" -d "$1" --schema=public -Fc',
                database,
                stdout=output,
            )
        with pending.open('rb') as source:
            pg(base, 'exec pg_restore --list', stdin=source)
        os.replace(pending, destination)
    finally:
        pending.unlink(missing_ok=True)
        if created:
            if not re.fullmatch(r'neon_backupcheck_[a-f0-9]{32}', database):
                raise ValueError('Unexpected local backup-check database name.')
            pg(base, 'exec dropdb -U "$POSTGRES_USER" "$1"', database)
    return destination


def backup_neon(
    *,
    verify_restore=False,
    env_file=None,
    directory=None,
    tools_compose=None,
    tools_env=None,
    tools_project=None,
):
    env_file = Path(env_file) if env_file else ROOT / '.env.hosting'
    values = dotenv_values(env_file, interpolate=False)
    token = uuid.uuid4().hex
    certificate = f'/tmp/gamevault-neon-backup-{token}.crt'
    environment = connection_environment((values.get('DATABASE_URL') or '').strip(), certificate)
    base = compose_command(
        tools_compose or ROOT / 'compose.yaml', tools_env or ROOT / '.env', tools_project
    )
    directory = Path(directory) if directory else ROOT / 'work/backups'
    directory.mkdir(parents=True, exist_ok=True)
    destination = directory / f'neon-{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}-{token[:8]}.dump'
    descriptor, filename = tempfile.mkstemp(prefix='neon-', suffix='.partial', dir=directory)
    pending = Path(filename)

    def execute(script, *args, input=None, stdout=subprocess.PIPE, remote=False):
        forwarded = [part for key in environment for part in ('-e', key)] if remote else []
        result = subprocess.run(
            [*base, 'exec', '-T', *forwarded, 'db', 'sh', '-c', script, 'neon-backup', *args],
            cwd=ROOT,
            env={**os.environ, **(environment if remote else {})},
            input=input,
            stdout=stdout,
            stderr=subprocess.PIPE,
        )
        if result.returncode:
            detail = result.stderr.decode('utf-8', errors='replace').lower()
            known = {
                'server version mismatch': 'server-version-mismatch',
                'read-only transaction': 'read-only-mode',
                'permission denied': 'insufficient-permission',
                'password authentication failed': 'credentials-rejected',
                'certificate verify failed': 'certificate-verification',
                'channel binding': 'channel-binding',
                'could not translate host name': 'dns-resolution',
                'timeout': 'connection-timeout',
                'root certificate file': 'certificate-store',
            }
            reason = next(
                (safe for needle, safe in known.items() if needle in detail), 'command-failed'
            )
            stage = (
                'remote-dump'
                if remote
                else ('certificate-write' if input is not None else 'certificate-cleanup')
            )
            raise BackupCommandError(stage, reason)

    try:
        with os.fdopen(descriptor, 'wb') as output:
            execute('umask 077; cat > "$1"', certificate, input=Path(certifi.where()).read_bytes())
            execute('exec pg_dump --schema=public -Fc', stdout=output, remote=True)
        with pending.open('rb') as source:
            pg(base, 'exec pg_restore --list', stdin=source)
        os.replace(pending, destination)
    finally:
        pending.unlink(missing_ok=True)
        if not re.fullmatch(r'/tmp/gamevault-neon-backup-[a-f0-9]{32}\.crt', certificate):
            raise ValueError('Unexpected temporary certificate path.')
        execute('rm -f -- "$1"', certificate)
    destination = make_portable(base, destination)
    if verify_restore:
        # Restores only to the fresh local restore_check_... database created by
        # the existing helper. Never write to Neon or the user's source database.
        restore_check(base, destination)
    digest = hashlib.sha256()
    with destination.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(block)
    return destination, digest.hexdigest()


def main():
    parser = argparse.ArgumentParser(description='Neon veritabanını özel yerel dosyaya yedekle.')
    parser.add_argument('--env-file', type=Path, default=ROOT / '.env.hosting')
    parser.add_argument('--verify-restore', action='store_true')
    args = parser.parse_args()
    try:
        archive, digest = backup_neon(env_file=args.env_file, verify_restore=args.verify_restore)
    except BackupCommandError as error:
        print(
            f'Neon yedeği tamamlanamadı: {error.stage} / {error.reason}. Gizli bağlantı ayrıntıları yazdırılmadı.'
        )
        return 1
    except Exception as error:
        print(
            f'Neon yedeği/kontrolü tamamlanamadı ({type(error).__name__}). Gizli değerler yazdırılmadı; work/backups klasörünü kontrol et.'
        )
        return 1
    print(f'Özel Neon yedeği hazır: {archive.name} ({archive.stat().st_size} bayt).')
    print('Arşiv SHA-256:', digest)
    if args.verify_restore:
        print(
            'Yeni geçici YEREL veritabanında geri açma ve migration kontrolü geçti; geçici veritabanı kaldırıldı.'
        )
    print(
        'Neon kayıtları değiştirilmedi. Ham Neon arşivi yanında korunur; taşınabilir arşiv Neon sütun sürüm metadatasını içermez.'
    )
    print('Bu işlem zamanlanmış otomatik yedek değildir.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
