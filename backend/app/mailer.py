"""SMTP delivery. No message bodies, reset links or credentials are logged."""
from email.message import EmailMessage
import smtplib
import ssl

from app.config import get_settings


def send_mail(recipient: str, subject: str, body: str):
    settings = get_settings()
    message = EmailMessage()
    message['From'] = f'GameVault <{settings.mail_from}>'
    message['To'] = recipient
    message['Subject'] = subject
    message.set_content(body)
    context = ssl.create_default_context()
    if settings.mail_security == 'ssl':
        connection = smtplib.SMTP_SSL(settings.mail_host, settings.mail_port, timeout=10, context=context)
    else:
        connection = smtplib.SMTP(settings.mail_host, settings.mail_port, timeout=10)
    with connection as smtp:
        if settings.mail_security == 'starttls':
            smtp.starttls(context=context)
        if settings.mail_username:
            smtp.login(settings.mail_username, settings.mail_password.get_secret_value())
        smtp.send_message(message)
