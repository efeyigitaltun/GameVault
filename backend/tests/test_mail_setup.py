from contextlib import contextmanager
import smtplib

from dotenv import dotenv_values
from pydantic import ValidationError
import pytest

from app import mail_setup
from app.config import Settings


@pytest.fixture
def files(tmp_path, monkeypatch):
    # These are synthetic credentials in pytest's isolated directory, never the user's .env.
    contents = '# Keep this comment\nPOSTGRES_PASSWORD=synthetic-db-secret\nGEMINI_API_KEY=synthetic-gemini-secret\nGOOGLE_CLIENT_SECRET=synthetic-google-secret\nMAIL_HOST=127.0.0.1\nMAIL_PORT=1025\nMAIL_SECURITY=none\nMAIL_USERNAME=\nMAIL_PASSWORD=\n'
    (tmp_path / '.env').write_text(contents, encoding='utf-8')
    settings = Settings(_env_file=tmp_path / '.env')
    monkeypatch.setattr(mail_setup, 'get_settings', lambda: settings)
    mail_setup.prepare(tmp_path)
    (tmp_path / '.env.resend').write_text('RESEND_TEST_EMAIL=owner@example.com\nRESEND_API_KEY=re_synthetic-test-key\n', encoding='utf-8')
    return tmp_path, contents


def test_prepare_preserves_existing_staging_file_and_active_settings(files):
    root, contents = files
    before = (root / '.env.resend').read_bytes()
    mail_setup.prepare(root)
    assert (root / '.env.resend').read_bytes() == before
    assert (root / '.env').read_text() == contents


def test_activate_checks_without_sending_then_merges_only_mail_fields(files, monkeypatch):
    root, contents = files
    @contextmanager
    def connection(settings):
        assert (root / '.env').read_text() == contents
        assert settings.mail_host == 'smtp.resend.com' and settings.mail_security == 'starttls'
        assert settings.mail_test_recipient == 'owner@example.com' and settings.mail_password.get_secret_value() == 're_synthetic-test-key'
        class SMTP:
            def noop(self):
                return 250, b'OK'
            def send_message(self, _):
                pytest.fail('Setup must not send email')
        yield SMTP()
    monkeypatch.setattr(mail_setup, 'smtp_connection', connection)
    mail_setup.activate(root)
    saved = dotenv_values(root / '.env')
    assert saved['MAIL_HOST'] == 'smtp.resend.com' and saved['MAIL_FROM'] == 'onboarding@resend.dev'
    assert saved['MAIL_USERNAME'] == 'resend' and saved['MAIL_PORT'] == '587'
    assert saved['MAIL_TEST_RECIPIENT'] == 'owner@example.com'
    assert saved['POSTGRES_PASSWORD'] == 'synthetic-db-secret' and saved['GEMINI_API_KEY'] == 'synthetic-gemini-secret'
    assert saved['GOOGLE_CLIENT_SECRET'] == 'synthetic-google-secret'
    assert (root / '.env').read_text().startswith('# Keep this comment\n')
    assert not list(root.glob('.env.mail-stage-*'))


@pytest.mark.parametrize('case', ['authentication', 'noop', 'concurrent_edit', 'replace_failure'])
def test_failed_activation_does_not_replace_active_settings(files, monkeypatch, case):
    root, contents = files
    @contextmanager
    def connection(_settings):
        if case == 'authentication':
            raise smtplib.SMTPAuthenticationError(535, b'private-provider-text')
        if case == 'concurrent_edit':
            (root / '.env').write_text(contents + '# New user edit\n', encoding='utf-8')
        class SMTP:
            def noop(self):
                return (550, b'NO') if case == 'noop' else (250, b'OK')
        yield SMTP()
    monkeypatch.setattr(mail_setup, 'smtp_connection', connection)
    if case == 'replace_failure':
        monkeypatch.setattr(mail_setup.os, 'replace', lambda *_: (_ for _ in ()).throw(OSError('synthetic write failure')))
    with pytest.raises((OSError, ValueError)):
        mail_setup.activate(root)
    assert (root / '.env').read_text() == contents + ('# New user edit\n' if case == 'concurrent_edit' else '')
    assert not list(root.glob('.env.mail-stage-*'))


@pytest.mark.parametrize('staging', ['RESEND_TEST_EMAIL=\nRESEND_API_KEY=\n',
    'RESEND_TEST_EMAIL=not-an-email\nRESEND_API_KEY=re_test\n',
    'RESEND_TEST_EMAIL=owner@example.com\nRESEND_API_KEY=re_test\nGOOGLE_CLIENT_SECRET=overwrite\n'])
def test_invalid_staging_does_not_connect_or_modify_settings(files, monkeypatch, staging):
    root, contents = files
    (root / '.env.resend').write_text(staging, encoding='utf-8')
    monkeypatch.setattr(mail_setup, 'smtp_connection', lambda *_: pytest.fail('Invalid staging must not connect'))
    with pytest.raises((ValueError, ValidationError)):
        mail_setup.activate(root)
    assert (root / '.env').read_text() == contents
