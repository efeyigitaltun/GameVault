"""One isolated backup/restore/encrypt run, usable on GitHub-hosted Linux runners."""

import argparse
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import uuid

from dotenv import dotenv_values
from pyrage import x25519

from backup_encryption import encrypt_archive
from database_backup import ROOT, compose_command
from neon_backup import backup_neon, connection_environment

JOB_ROOT = ROOT / 'work/backup-jobs'
OUTPUT_ROOT = ROOT / 'work/encrypted-backups'
MAX_ENCRYPTED_BYTES = 10 * 1024 * 1024


def cleanup_files(directory):
    directory = Path(directory).resolve()
    if directory.parent != JOB_ROOT.resolve() or not re.fullmatch(r'[a-f0-9]{32}', directory.name):
        raise ValueError('Refusing an unexpected private backup directory.')
    data = directory / 'data'
    if data.exists():
        for file in data.iterdir():
            if (
                not file.is_file()
                or file.is_symlink()
                or file.resolve().parent != data.resolve()
                or file.suffix not in ('.dump', '.partial')
            ):
                raise ValueError('Unexpected private backup file; no recursive cleanup allowed.')
            file.unlink()
        data.rmdir()
    for name in ('.env.tools', '.env.neon', 'compose.yaml'):
        file = directory / name
        if file.is_symlink() or file.resolve().parent != directory:
            raise ValueError('Unexpected private settings path.')
        file.unlink(missing_ok=True)
    directory.rmdir()


def run_job(database_url, recipient, *, output_directory=None):
    # Validate before starting a container, opening a DB connection or writing credentials.
    connection_environment(database_url, '/tmp/check-only.crt')
    x25519.Recipient.from_str(recipient.strip())
    output_directory = Path(output_directory) if output_directory else OUTPUT_ROOT
    if output_directory.resolve().is_relative_to(JOB_ROOT.resolve()):
        raise ValueError('Encrypted output must not be inside the temporary plaintext directory.')
    token = uuid.uuid4().hex
    project = 'gamevault-backupjob-' + token[:12]
    directory = JOB_ROOT / token
    directory.mkdir(parents=True, mode=0o700)
    tools_env = directory / '.env.tools'
    neon_env = directory / '.env.neon'
    compose_file = directory / 'compose.yaml'
    base = compose_command(compose_file, tools_env, project)

    def compose(*args):
        result = subprocess.run(
            [*base, *args], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE
        )
        if result.returncode:
            raise RuntimeError('Isolated backup tools did not complete. Raw output omitted.')

    started = False
    try:
        from backup_encryption import private_write

        private_write(
            tools_env,
            'POSTGRES_USER=gamevault\nPOSTGRES_DB=gamevault_backup\nPOSTGRES_PASSWORD='
            + secrets.token_urlsafe(32)
            + '\n',
        )
        private_write(neon_env, 'DATABASE_URL=' + json.dumps(database_url) + '\n')
        compose_file.write_text(
            """services:
  db:
    image: postgres:18.6
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes: [backup_data:/var/lib/postgresql]
    healthcheck:
      test: [CMD-SHELL, 'pg_isready -U gamevault -d gamevault_backup']
      interval: 2s
      timeout: 3s
      retries: 30
volumes:
  backup_data:
""",
            encoding='utf-8',
        )
        started = True
        compose('up', '-d', '--wait', '--wait-timeout', '120')
        archive, _ = backup_neon(
            env_file=neon_env,
            directory=directory / 'data',
            verify_restore=True,
            tools_compose=compose_file,
            tools_env=tools_env,
            tools_project=project,
        )
        encrypted, manifest = encrypt_archive(archive, output_directory, recipient)
        if encrypted.stat().st_size > MAX_ENCRYPTED_BYTES:
            # Bound this workflow's retained storage before handing anything to
            # GitHub. Existing outputs from other runs are never removed.
            encrypted.unlink()
            manifest.unlink()
            raise ValueError(
                'Encrypted backup exceeds the 10 MiB storage guard; review retention/storage before increasing it.'
            )
        print('Backup, portable restore verification and age encryption completed.', flush=True)
        print('Encrypted output:', encrypted.name, flush=True)
        return encrypted, manifest
    finally:
        failed = False
        if started:
            if not re.fullmatch(r'gamevault-backupjob-[a-f0-9]{12}', project):
                raise ValueError('Unexpected Docker cleanup target.')
            try:
                compose('down', '--volumes', '--remove-orphans')
            except Exception:
                failed = True
        try:
            cleanup_files(directory)
        except Exception:
            failed = True
        if failed:
            raise RuntimeError(
                'Backup cleanup incomplete; encrypted artifact must not be uploaded.'
            )


def main():
    parser = argparse.ArgumentParser(
        description='Tek bir izole, doğrulanan ve şifrelenen otomatik yedek çalıştır.'
    )
    parser.add_argument('--settings-file', type=Path)
    args = parser.parse_args()
    values = (
        dotenv_values(args.settings_file, interpolate=False) if args.settings_file else os.environ
    )
    try:
        database_url = values.get('NEON_BACKUP_DATABASE_URL', '')
        recipient = values.get('BACKUP_AGE_RECIPIENT', '')
        if not database_url or not recipient:
            raise ValueError('Configure the backup-only database secret and public age recipient.')
        run_job(database_url, recipient)
    except Exception as error:
        print(
            f'Encrypted backup job failed ({type(error).__name__}). Credentials and raw provider output were not printed.'
        )
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
