"""Private PostgreSQL backup and optional restore into a new disposable database.

Never restores over the source database and never passes a database password in arguments.
Runs on Windows or Linux with Python 3.11+ and Docker Compose.
"""

import argparse
from datetime import datetime, timezone
import os
from pathlib import Path
import re
import subprocess
import tempfile
import uuid

ROOT = Path(__file__).resolve().parents[1]


def compose_command(compose_file, env_file, project=None):
    command = ['docker', 'compose', '--env-file', str(env_file), '-f', str(compose_file)]
    if project:
        if not re.fullmatch(r'[a-z0-9][a-z0-9_-]{0,62}', project):
            raise ValueError('Invalid Compose project name.')
        command.extend(['-p', project])
    return command


def pg(base, script, *args, stdin=None, stdout=subprocess.PIPE):
    result = subprocess.run(
        [*base, 'exec', '-T', 'db', 'sh', '-c', script, 'backup-tool', *args],
        cwd=ROOT,
        stdin=stdin,
        stdout=stdout,
        stderr=subprocess.PIPE,
    )
    if result.returncode:
        # Provider/container output may contain connection details; do not print it.
        raise RuntimeError(
            'PostgreSQL backup/check command failed. Check the db service and configuration.'
        )
    return result.stdout


def restore_check(base, archive):
    database = 'restore_check_' + uuid.uuid4().hex
    created = False
    try:
        pg(base, 'exec createdb -U "$POSTGRES_USER" "$1"', database)
        created = True
        # A schema-filtered dump includes CREATE SCHEMA public. Only remove the
        # empty default schema in the new database that this invocation owns.
        pg(
            base,
            'exec psql -U "$POSTGRES_USER" -d "$1" -v ON_ERROR_STOP=1 -c "DROP SCHEMA public"',
            database,
        )
        with archive.open('rb') as source:
            pg(
                base,
                'exec pg_restore -U "$POSTGRES_USER" --exit-on-error --no-owner --no-privileges -d "$1"',
                database,
                stdin=source,
            )
        head = pg(
            base,
            'exec psql -U "$POSTGRES_USER" -d "$1" -At -c "SELECT version_num FROM public.alembic_version"',
            database,
        )
        if not re.fullmatch(rb'[a-zA-Z0-9_]{1,64}\s*', head):
            raise RuntimeError('Restored migration version could not be verified.')
    finally:
        # This name was generated here; only drop it if this invocation created it.
        if created:
            if not re.fullmatch(r'restore_check_[a-f0-9]{32}', database):
                raise RuntimeError('Refusing unexpected restore-check database name.')
            pg(base, 'exec dropdb -U "$POSTGRES_USER" "$1"', database)


def backup(compose_file, env_file, project=None, *, verify_restore=False, directory=None):
    base = compose_command(compose_file, env_file, project)
    directory = Path(directory) if directory else ROOT / 'work' / 'backups'
    directory.mkdir(parents=True, exist_ok=True)
    name = f'gamevault-{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}-{uuid.uuid4().hex[:8]}.dump'
    destination = directory / name
    descriptor, filename = tempfile.mkstemp(prefix='backup-', suffix='.partial', dir=directory)
    pending = Path(filename)
    try:
        with os.fdopen(descriptor, 'wb') as output:
            pg(
                base,
                'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --schema=public -Fc',
                stdout=output,
            )
        with pending.open('rb') as source:
            pg(base, 'exec pg_restore --list', stdin=source)
        # Keep a valid backup even if the optional restore check subsequently fails.
        os.replace(pending, destination)
    finally:
        pending.unlink(missing_ok=True)
    if verify_restore:
        restore_check(base, destination)
    return destination


def main():
    parser = argparse.ArgumentParser(
        description='Veritabanını yedekle; isteğe bağlı yeni geçici veritabanına geri yükleyip kontrol et.'
    )
    parser.add_argument('--compose-file', type=Path, default=ROOT / 'compose.yaml')
    parser.add_argument('--env-file', type=Path, default=ROOT / '.env')
    parser.add_argument('--project')
    parser.add_argument('--verify-restore', action='store_true')
    args = parser.parse_args()
    try:
        archive = backup(
            args.compose_file, args.env_file, args.project, verify_restore=args.verify_restore
        )
    except (OSError, ValueError, RuntimeError):
        print(
            'Yedekleme veya geri yükleme kontrolü tamamlanamadı. Kaynak veritabanının üzerine yazılmadı; work/backups klasörünü kontrol et.'
        )
        return 1
    print(f'Özel yedek hazır: work/backups/{archive.name} ({archive.stat().st_size} bayt).')
    if args.verify_restore:
        print(
            'Yeni geçici veritabanına geri yükleme ve migration kontrolü geçti; geçici veritabanı kaldırıldı.'
        )
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
