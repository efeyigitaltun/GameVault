from email import policy
from email.parser import BytesParser
import smtplib
import ssl
from pydantic import SecretStr, ValidationError

import pytest

from app.config import Settings, get_settings
from app.mailer import send_mail
from app import mail_check


@pytest.mark.parametrize('security', ['none', 'starttls', 'ssl'])
def test_smtp_delivers_message_and_uses_expected_transport(monkeypatch, security):
    settings = get_settings().model_copy(update={'mail_host': '127.0.0.1', 'mail_port': 1025,
        'mail_security': security, 'mail_username': '', 'mail_test_recipient': None})
    monkeypatch.setattr('app.mailer.get_settings', lambda: settings)
    events = []
    class SMTP:
        def __init__(self, host, port, **kwargs):
            events.append(('connect', host, port, 'context' in kwargs))
        def __enter__(self):
            return self
        def __exit__(self, *_):
            events.append(('closed',))
        def ehlo_or_helo_if_needed(self):
            events.append(('hello',))
        def ehlo(self):
            events.append(('hello-after-tls',))
        def starttls(self, **kwargs):
            events.append(('starttls', bool(kwargs.get('context'))))
        def send_message(self, message):
            parsed = BytesParser(policy=policy.default).parsebytes(message.as_bytes())
            assert parsed['To'] == 'test@example.com'
            assert parsed['Subject'] == 'Şifre yenileme'
            assert parsed.get_content().strip() == 'Türkçe deneme içeriği'
            events.append(('sent',))
    monkeypatch.setattr('app.mailer.smtplib.SMTP', SMTP)
    monkeypatch.setattr('app.mailer.smtplib.SMTP_SSL', SMTP)
    send_mail('test@example.com', 'Şifre yenileme', 'Türkçe deneme içeriği')
    assert events[0] == ('connect', '127.0.0.1', 1025, security == 'ssl')
    assert (('starttls', True) in events) == (security == 'starttls')
    assert events[-2:] == [('sent',), ('closed',)]


@pytest.mark.parametrize('security', ['starttls', 'ssl'])
def test_check_authenticates_over_tls_without_sending_email(monkeypatch, security, capsys):
    settings = get_settings().model_copy(update={'mail_host': 'smtp.example.com', 'mail_port': 587,
        'mail_security': security, 'mail_username': 'sender@example.com', 'mail_password': SecretStr('private-test-app-password')})
    monkeypatch.setattr('app.mailer.get_settings', lambda: settings)
    monkeypatch.setattr('app.mail_check.get_settings', lambda: settings)
    events = []
    class SMTP:
        def __init__(self, host, port, **kwargs):
            events.append('tls-connected' if 'context' in kwargs else 'connected')
        def __enter__(self):
            return self
        def __exit__(self, *_):
            events.append('closed')
        def ehlo_or_helo_if_needed(self):
            events.append('hello')
        def starttls(self, *, context):
            assert context.verify_mode == ssl.CERT_REQUIRED and context.check_hostname
            events.append('tls')
        def ehlo(self):
            events.append('hello-after-tls')
        def login(self, username, password):
            assert username == settings.mail_username and password == 'private-test-app-password'
            assert 'tls' in events or 'tls-connected' in events
            events.append('login')
        def noop(self):
            events.append('noop')
            return 250, b'OK'
        def send_message(self, _message):
            pytest.fail('Connection check must never send mail')
    monkeypatch.setattr('app.mailer.smtplib.SMTP', SMTP)
    monkeypatch.setattr('app.mailer.smtplib.SMTP_SSL', SMTP)
    assert mail_check.main() == 0
    assert events[-3:] == ['login', 'noop', 'closed']
    output = capsys.readouterr().out
    assert 'E-posta gönderilmedi' in output and 'teslim henüz doğrulanmadı' in output
    assert 'private-test-app-password' not in output and 'sender@example.com' not in output


@pytest.mark.parametrize('failure,expected', [(smtplib.SMTPAuthenticationError(535, b'private-provider-response'), 'giriş bilgileri kabul edilmedi'),
    (ssl.SSLCertVerificationError('private-provider-response'), 'güvenli bağlantısı doğrulanamadı'),
    (TimeoutError('private-provider-response'), 'sunucusuna ulaşılamadı'),
    (smtplib.SMTPNotSupportedError('private-provider-response'), 'yöntemini desteklemiyor'),
    (smtplib.SMTPResponseException(550, b'private-provider-response'), 'bağlantısı doğrulanamadı')])
def test_connection_failures_are_nonzero_and_never_print_provider_details(monkeypatch, capsys, failure, expected):
    def unavailable():
        raise failure
    monkeypatch.setattr(mail_check, 'check_connection', unavailable)
    assert mail_check.main() == 1
    output = capsys.readouterr().out
    assert expected in output and 'private-provider-response' not in output


@pytest.mark.parametrize('username,password', [('sender@example.com', ''), ('', 'private-test-app-password')])
def test_smtp_credentials_must_be_complete(username, password):
    with pytest.raises(ValidationError):
        Settings(_env_file=None, postgres_password='disposable-db-password', mail_security='starttls',
                 mail_username=username, mail_password=password)


def test_recipient_restriction_blocks_other_addresses_before_connecting(monkeypatch):
    settings = get_settings().model_copy(update={'mail_test_recipient': 'owner@example.com'})
    monkeypatch.setattr('app.mailer.get_settings', lambda: settings)
    def unexpected(*_, **__):
        pytest.fail('No SMTP connection may be opened for other recipients')
    monkeypatch.setattr('app.mailer.smtplib.SMTP', unexpected)
    monkeypatch.setattr('app.mailer.smtplib.SMTP_SSL', unexpected)
    with pytest.raises(ValueError):
        send_mail('other@example.com', 'Test', 'No delivery')


def test_empty_recipient_setting_keeps_local_mail_unrestricted():
    settings = Settings(_env_file=None, postgres_password='disposable-db-password', mail_test_recipient='')
    assert settings.mail_test_recipient is None
