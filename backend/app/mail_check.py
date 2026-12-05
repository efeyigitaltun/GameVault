"""Check SMTP connection/TLS/login without sending an email or exposing settings."""

import smtplib
import ssl

from pydantic import ValidationError

from app.config import get_settings
from app.mailer import smtp_connection


def check_connection():
    with smtp_connection() as smtp:
        code, _ = smtp.noop()
        if code != 250:
            raise smtplib.SMTPResponseException(code, b'Unexpected connection check response')


def main():
    try:
        settings = get_settings()
        check_connection()
    except ValidationError:
        print(
            'E-posta ayarları geçersiz. .env içindeki SMTP, TLS ve uygulama adresi alanlarını kontrol et.'
        )
    except smtplib.SMTPAuthenticationError:
        print(
            'SMTP giriş bilgileri kabul edilmedi. Kullanıcı adını ve sağlayıcının uygulama şifresini kontrol et.'
        )
    except ssl.SSLError:
        print(
            'SMTP güvenli bağlantısı doğrulanamadı. TLS ayarlarını, sistem tarihini ve sertifikaları kontrol et.'
        )
    except smtplib.SMTPNotSupportedError:
        print(
            'SMTP sunucusu seçilen TLS veya giriş yöntemini desteklemiyor. Sağlayıcının bağlantı ayarlarını kontrol et.'
        )
    except (ValueError, smtplib.SMTPException):
        print('SMTP bağlantısı doğrulanamadı. E-posta yapılandırmasını kontrol et.')
    except (TimeoutError, OSError):
        print('SMTP sunucusuna ulaşılamadı. Sunucu, port ve internet bağlantısını kontrol et.')
    else:
        authenticated = bool(settings.mail_username)
        print(
            'SMTP bağlantısı başarılı.'
            + (
                ' Kimlik doğrulaması başarılı.'
                if authenticated
                else ' SMTP giriş bilgisi kullanılmadı.'
            )
        )
        print('E-posta gönderilmedi; gelen kutusuna teslim henüz doğrulanmadı.')
        return 0
    return 1


if __name__ == '__main__':
    raise SystemExit(main())
