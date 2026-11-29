"""SMTP delivery. No message bodies, reset links or credentials are logged."""
from email.message import EmailMessage
from contextlib import contextmanager
import smtplib
import ssl

from app.config import get_settings


@contextmanager
def smtp_connection(settings=None):
    settings = get_settings() if settings is None else settings
    if not settings.mail_host:
        raise ValueError('SMTP host is not configured.')
    context = ssl.create_default_context() if settings.mail_security != 'none' else None
    if settings.mail_security == 'ssl':
        connection = smtplib.SMTP_SSL(settings.mail_host, settings.mail_port, timeout=10, context=context)
    else:
        connection = smtplib.SMTP(settings.mail_host, settings.mail_port, timeout=10)
    with connection as smtp:
        smtp.ehlo_or_helo_if_needed()
        if settings.mail_security == 'starttls':
            smtp.starttls(context=context)
            smtp.ehlo()
        if settings.mail_username:
            smtp.login(settings.mail_username, settings.mail_password.get_secret_value())
        yield smtp


def send_mail(recipient: str, subject: str, body: str):
    settings = get_settings()
    if settings.mail_test_recipient and recipient.strip().casefold() != str(settings.mail_test_recipient).casefold():
        raise ValueError('Recipient is outside the configured local test address.')
    message = EmailMessage()
    message['From'] = f'GameVault <{settings.mail_from}>'
    message['To'] = recipient
    message['Subject'] = subject
    message.set_content(body)
    with smtp_connection(settings) as smtp:
        smtp.send_message(message)
