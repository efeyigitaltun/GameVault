from email import policy
from email.parser import BytesParser

import pytest

from app.config import get_settings
from app.mailer import send_mail


@pytest.mark.parametrize('security', ['none', 'starttls', 'ssl'])
def test_smtp_delivers_message_and_uses_expected_transport(monkeypatch, security):
    settings = get_settings().model_copy(update={'mail_host': '127.0.0.1', 'mail_port': 1025,
        'mail_security': security, 'mail_username': ''})
    monkeypatch.setattr('app.mailer.get_settings', lambda: settings)
    events = []
    class SMTP:
        def __init__(self, host, port, **kwargs):
            events.append(('connect', host, port, 'context' in kwargs))
        def __enter__(self):
            return self
        def __exit__(self, *_):
            events.append(('closed',))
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
