"""SMTP or Resend HTTPS delivery; no bodies, reset links or credentials logged."""

from email.message import EmailMessage
from contextlib import contextmanager
import smtplib
import ssl
import httpx

from app.config import get_settings


@contextmanager
def smtp_connection(settings=None):
    settings = get_settings() if settings is None else settings
    if settings.mail_transport != 'smtp':
        raise ValueError('SMTP check is unavailable for the HTTPS mail transport.')
    if not settings.mail_host:
        raise ValueError('SMTP host is not configured.')
    context = ssl.create_default_context() if settings.mail_security != 'none' else None
    if settings.mail_security == 'ssl':
        connection = smtplib.SMTP_SSL(
            settings.mail_host, settings.mail_port, timeout=10, context=context
        )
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
    if (
        settings.mail_test_recipient
        and recipient.strip().casefold() != str(settings.mail_test_recipient).casefold()
    ):
        raise ValueError('Recipient is outside the configured local test address.')
    if settings.mail_transport == 'resend':
        try:
            with httpx.Client(
                timeout=httpx.Timeout(10, connect=3), trust_env=False, follow_redirects=False
            ) as client:
                response = client.post(
                    'https://api.resend.com/emails',
                    headers={
                        'Authorization': f'Bearer {settings.resend_api_key.get_secret_value()}'
                    },
                    json={
                        'from': f'GameVault <{settings.mail_from}>',
                        'to': [recipient],
                        'subject': subject,
                        'text': body,
                    },
                )
                if not 200 <= response.status_code < 300:
                    raise ValueError('Mail provider did not accept the request.')
                data = response.json()
                if (
                    not isinstance(data, dict)
                    or not isinstance(data.get('id'), str)
                    or not data['id'].strip()
                ):
                    raise ValueError('Mail provider returned an invalid response.')
        except (httpx.HTTPError, ValueError):
            raise ValueError('HTTPS mail delivery could not be confirmed.') from None
        return
    message = EmailMessage()
    message['From'] = f'GameVault <{settings.mail_from}>'
    message['To'] = recipient
    message['Subject'] = subject
    message.set_content(body)
    with smtp_connection(settings) as smtp:
        smtp.send_message(message)
