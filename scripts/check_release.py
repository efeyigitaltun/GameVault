"""Smoke-test the built release images with isolated data and no external service keys."""

import argparse
import json
import os
from pathlib import Path
import re
import secrets
import socket
import subprocess
import time
import uuid

import httpx

from database_backup import backup

ROOT = Path(__file__).resolve().parents[1]


def free_port():
    with socket.socket() as server:
        server.bind(('127.0.0.1', 0))
        return server.getsockname()[1]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        '--hosted', action='store_true', help='Test the single-service managed-host image.'
    )
    args = parser.parse_args()
    project = 'gamevault-releasecheck-' + uuid.uuid4().hex[:12]
    http_port, https_port = free_port(), free_port()
    while https_port == http_port:
        https_port = free_port()
    origin = f'http://127.0.0.1:{http_port}'
    values = {
        'POSTGRES_USER': 'gamevault',
        'POSTGRES_DB': 'gamevault',
        'POSTGRES_PASSWORD': secrets.token_urlsafe(32),
        'APP_ENV': 'development',
        'AUTH_COOKIE_SECURE': 'false',
        'PUBLIC_APP_URL': origin,
        'SITE_ADDRESS': ':80',
        'BIND_ADDRESS': '127.0.0.1',
        'HTTP_PORT': str(http_port),
        'HTTPS_PORT': str(https_port),
        'GOOGLE_CLIENT_ID': '',
        'GOOGLE_CLIENT_SECRET': '',
        'GEMINI_API_KEY': '',
        'MAIL_HOST': '',
        'MAIL_USERNAME': '',
        'MAIL_PASSWORD': '',
        'MAIL_TEST_RECIPIENT': '',
        'MAIL_TRANSPORT': 'smtp',
        'RESEND_API_KEY': '',
        'DATABASE_URL': '',
        'AUTH_ALLOWED_ORIGINS': origin,
        'POSTGRES_HOST': 'db',
        'POSTGRES_PORT': '5432',
    }
    if args.hosted:
        values['RENDER'] = 'true'
        values['HOSTED_TRUSTED_PROXIES'] = ''
        values['DATABASE_URL'] = (
            f'postgresql://gamevault:{values["POSTGRES_PASSWORD"]}@db:5432/gamevault?sslmode=disable'
        )
    environment = {**os.environ, **values}
    env_file = ROOT / 'work' / f'.env.{project}'
    env_file.parent.mkdir(exist_ok=True)
    env_file.write_text(
        '\n'.join(f'{key}={value}' for key, value in values.items()) + '\n', encoding='utf-8'
    )
    compose_file = ROOT / 'compose.production.yaml'
    if args.hosted:
        compose_file = ROOT / 'work' / f'compose.{project}.yaml'
        quoted_env = env_file.as_posix().replace("'", "''")
        compose_file.write_text(
            f"""services:
  db:
    image: postgres:18.6
    env_file: ['{quoted_env}']
    volumes: [postgres_data:/var/lib/postgresql]
    healthcheck:
      test: [CMD-SHELL, 'pg_isready -U gamevault -d gamevault']
      interval: 2s
      timeout: 3s
      retries: 20
  api:
    image: gamevault-hosted:local
    env_file: ['{quoted_env}']
    environment:
      PORT: '8000'
    read_only: true
    tmpfs: [/tmp]
    ports: ['127.0.0.1:{http_port}:8000']
    depends_on:
      db:
        condition: service_healthy
    healthcheck:
      test: [CMD, python, -c, "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=3).read()"]
      interval: 3s
      timeout: 5s
      retries: 20
volumes:
  postgres_data:
""",
            encoding='utf-8',
        )
    compose = [
        'docker',
        'compose',
        '--env-file',
        str(env_file),
        '-f',
        str(compose_file),
        '-p',
        project,
    ]

    def run(*args, capture=False):
        return subprocess.run(
            [*compose, *args],
            cwd=ROOT,
            env=environment,
            check=True,
            stdout=subprocess.PIPE if capture else None,
            stderr=subprocess.PIPE if capture else None,
        )

    def ready(client):
        deadline = time.monotonic() + 45
        while time.monotonic() < deadline:
            try:
                if client.get('/api/health').status_code == 200:
                    return
            except httpx.HTTPError:
                pass
            time.sleep(1)
        raise RuntimeError('Release API did not become ready.')

    try:
        run('config', '--quiet')
        run('up', '-d', '--wait', '--wait-timeout', '120')
        with httpx.Client(
            base_url=origin,
            timeout=15,
            trust_env=False,
            headers={'CF-Connecting-IP': '8.8.8.8', 'X-Forwarded-For': '4.4.4.4'}
            if args.hosted
            else None,
        ) as client:
            ready(client)
            if args.hosted:
                assert (
                    client.get('/api/health').headers.get('x-gamevault-client-source')
                    == 'render-cloudflare'
                )
            for path in ('/', '/giris', '/profil', '/oyun/release-probe'):
                response = client.get(path)
                assert (
                    response.status_code == 200 and 'text/html' in response.headers['content-type']
                )
                assert response.headers['x-content-type-options'] == 'nosniff'
            missing = client.get('/api/not-a-route')
            assert (
                missing.status_code == 404 and 'application/json' in missing.headers['content-type']
            )
            assert client.get('/assets/not-a-file.svg').status_code == 404
            assert client.get('/api/auth/google').json()['enabled'] is False
            credentials = {
                'username': 'ReleaseProbe',
                'email': 'release-probe@example.com',
                'password': 'Release check passphrase 2026!',
            }
            headers = {'Origin': origin}
            created = client.post('/api/auth/register', json=credentials, headers=headers)
            assert created.status_code == 201 and not client.cookies.get('gamevault_session')
            login = client.post(
                '/api/auth/login',
                json={key: credentials[key] for key in ('email', 'password')},
                headers=headers,
            )
            assert login.status_code == 200
            headers['X-CSRF-Token'] = login.json()['csrfToken']
            assert (
                client.post(
                    '/api/auth/logout', headers={'Origin': 'https://untrusted.example'}
                ).status_code
                == 403
            )
            run(
                'exec',
                '-T',
                'api',
                'python',
                '-m',
                'app.admin_account',
                '--username',
                'ReleaseProbe',
                '--role',
                'admin',
                '--apply',
            )
            data = {
                'slug': 'release-probe',
                'title': 'Release Probe',
                'theme': 'Keşif',
                'description': 'Release check',
                'about': 'Only synthetic data',
                'genres': ['Macera'],
                'platforms': ['PC'],
                'tags': [],
                'languages': ['Türkçe'],
                'mode': 'Tek oyunculu',
                'cover': 'upload',
                'popularity': 0,
                'isFeatured': True,
            }
            photo = (ROOT / 'frontend/tests/fixtures/avatar-crop.png').read_bytes()
            saved = client.post(
                '/api/admin/games-with-cover',
                files={
                    'game': (None, json.dumps(data)),
                    'cover': ('cover.png', photo, 'image/png'),
                },
                headers=headers,
            )
            assert saved.status_code == 201
            public = client.get('/api/games/release-probe').json()
            cover = client.get(public['artwork']['card'])
            assert cover.status_code == 200 and cover.headers['content-type'] == 'image/webp'
            assert 'sandbox' in cover.headers['content-security-policy']
            assert (
                client.put(
                    '/api/me/library/release-probe', json={'status': 'completed'}, headers=headers
                ).status_code
                == 200
            )
            assert (
                client.put(
                    '/api/me/reviews/release-probe',
                    json={'rating': 5, 'text': 'Persistent release check'},
                    headers=headers,
                ).status_code
                == 200
            )
            oversized = client.post(
                '/api/admin/games-with-cover',
                content=b'x' * (6 * 1024 * 1024),
                headers={**headers, 'Content-Type': 'multipart/form-data; boundary=probe'},
            )
            assert oversized.status_code == 413
            run('restart', 'db')
            ready(client)
            assert client.get('/api/games/release-probe').json()['rating'] == 5
            assert client.get('/api/me/library').json()['items'][0]['status'] == 'completed'
            assert client.get(public['artwork']['card']).content == cover.content
            if args.hosted:
                result = client.get(
                    '/api/auth/google/callback?code=release-log-probe&state=release-state-probe'
                )
                assert result.status_code == 303
                logs = run('logs', '--no-color', 'api', capture=True).stdout
                assert b'release-log-probe' not in logs and b'release-state-probe' not in logs
                # Starting again must accept the already-current migration state.
                run('restart', 'api')
            else:
                run('stop', 'api')
                try:
                    result = client.get(
                        '/api/auth/google/callback?code=release-log-probe&state=release-state-probe'
                    )
                    assert result.status_code >= 500
                    logs = run('logs', '--no-color', 'web', capture=True).stdout
                    assert b'release-log-probe' not in logs and b'release-state-probe' not in logs
                finally:
                    run('start', 'api')
            ready(client)
        # The backup subprocess uses only this test project's private settings file.
        archive = backup(compose_file, env_file, project, verify_restore=True)
        print(f'Release check passed. Synthetic backup verified: {archive.name}', flush=True)
    finally:
        if not re.fullmatch(r'gamevault-releasecheck-[a-f0-9]{12}', project):
            raise RuntimeError('Refusing unexpected cleanup target.')
        # Volumes and containers belong to the random project created by this invocation.
        run('down', '--volumes', '--remove-orphans')
        env_file.unlink(missing_ok=True)
        if args.hosted:
            compose_file.unlink(missing_ok=True)


if __name__ == '__main__':
    main()
