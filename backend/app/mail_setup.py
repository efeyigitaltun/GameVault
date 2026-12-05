"""Stage Resend test credentials and activate only SMTP fields after a connection check."""

import argparse
import os
from pathlib import Path
import tempfile

from dotenv import dotenv_values, set_key

from app.config import ROOT, Settings, get_settings
from app.mailer import smtp_connection


def prepare(root: Path = ROOT):
    destination = root / '.env.resend'
    if not destination.exists():
        with destination.open('x', encoding='utf-8') as output:
            output.write(
                '# Resend local test only. Never paste this file into chat.\n'
                '# Email: the same address as your Resend account.\n'
                'RESEND_TEST_EMAIL=\nRESEND_API_KEY=\n'
            )
    return destination


def activate(root: Path = ROOT):
    values = dotenv_values(root / '.env.resend', encoding='utf-8-sig', interpolate=False)
    if set(values) != {'RESEND_TEST_EMAIL', 'RESEND_API_KEY'}:
        raise ValueError('Expected only test email and API key fields.')
    email, key = (values.get(name) or '' for name in ('RESEND_TEST_EMAIL', 'RESEND_API_KEY'))
    if not email or not key or key.strip() != key:
        raise ValueError('Complete the private staging file before activation.')
    current = get_settings()
    if current.app_env != 'development':
        raise ValueError('Resend test setup is only for local development.')
    updates = {
        'MAIL_HOST': 'smtp.resend.com',
        'MAIL_PORT': '587',
        'MAIL_SECURITY': 'starttls',
        'MAIL_FROM': 'onboarding@resend.dev',
        'MAIL_USERNAME': 'resend',
        'MAIL_PASSWORD': key,
        'MAIL_TEST_RECIPIENT': email,
    }
    candidate = Settings(
        _env_file=None,
        **{**current.model_dump(), **{name.lower(): value for name, value in updates.items()}},
    )
    destination = root / '.env'
    original = destination.read_bytes()
    # AUTH + NOOP validate connectivity only: no MAIL FROM, RCPT TO or DATA command.
    with smtp_connection(candidate) as smtp:
        code, _ = smtp.noop()
        if code != 250:
            raise ValueError('SMTP connection check was not accepted.')
    # Keep unrelated PostgreSQL/Google/Gemini settings and comments intact. Swap all mail fields together.
    descriptor, filename = tempfile.mkstemp(prefix='.env.mail-stage-', dir=root)
    stage = Path(filename)
    try:
        with os.fdopen(descriptor, 'wb') as output:
            output.write(original)
        for name, value in updates.items():
            set_key(stage, name, str(value), quote_mode='always', encoding='utf-8')
        if destination.read_bytes() != original:
            raise ValueError('Settings changed during the check; retry after closing the editor.')
        os.replace(stage, destination)
    finally:
        stage.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(
        description='Resend deneme ayarlarını gizli değerleri göstermeden hazırla veya etkinleştir.'
    )
    parser.add_argument('action', choices=['prepare', 'activate'])
    args = parser.parse_args()
    try:
        if args.action == 'prepare':
            prepare()
            print('.env.resend hazır. Mevcut uygulama ayarları değiştirilmedi.')
        else:
            activate()
            print('Resend deneme ayarları kaydedildi. API yeniden başlatılmalı.')
            print('E-posta gönderilmedi; sadece bağlantı ve giriş kontrol edildi.')
    except (ValueError, OSError) as error:
        # SMTP/TLS exceptions inherit OSError. Never print their response bodies or submitted values.
        print(
            f'İşlem tamamlanamadı ({type(error).__name__}). Yerel dosya alanlarını ve Resend bağlantısını kontrol et.'
        )
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
