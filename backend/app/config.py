from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import EmailStr, Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    postgres_user: str = "gamevault"
    postgres_password: SecretStr
    postgres_db: str = "gamevault"
    postgres_host: str = "127.0.0.1"
    postgres_port: int = 5433
    app_env: str = "development"
    auth_cookie_secure: bool = False
    gemini_api_key: SecretStr = SecretStr('')
    gemini_model: str = 'gemini-3.5-flash-lite'
    public_app_url: str = 'http://127.0.0.1:5173'
    google_client_id: str = ''
    google_client_secret: SecretStr = SecretStr('')
    mail_host: str = ''
    mail_port: int = Field(default=1025, ge=1, le=65535)
    mail_from: EmailStr = 'noreply@gamevault.example.com'
    mail_username: str = ''
    mail_password: SecretStr = SecretStr('')
    mail_security: Literal['none', 'starttls', 'ssl'] = 'none'
    mail_test_recipient: EmailStr | None = None
    auth_allowed_origins: str = "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8765,http://localhost:8765"

    @field_validator('mail_test_recipient', mode='before')
    @classmethod
    def optional_test_recipient(cls, value):
        return None if value == '' else value

    @field_validator('public_app_url')
    @classmethod
    def app_origin(cls, value):
        value = value.rstrip('/')
        parsed = urlsplit(value)
        if (parsed.scheme not in ('http', 'https') or not parsed.hostname or parsed.username or parsed.password
                or parsed.path or parsed.query or parsed.fragment or any(c.isspace() for c in value)):
            raise ValueError('PUBLIC_APP_URL must be a fixed HTTP(S) origin without a path or credentials.')
        return value

    @model_validator(mode="after")
    def require_production_https(self):
        if self.app_env != "development":
            if not self.auth_cookie_secure or any(not origin.strip().startswith("https://") for origin in self.auth_allowed_origins.split(",")):
                raise ValueError("Non-development authentication requires Secure cookies and HTTPS origins.")
            if not self.public_app_url.startswith('https://'):
                raise ValueError('Password reset links require HTTPS outside development.')
            if self.mail_host and self.mail_security == 'none':
                raise ValueError('SMTP requires TLS outside development.')
        if self.mail_username and self.mail_security == 'none':
            raise ValueError('SMTP credentials require TLS.')
        if bool(self.mail_username) != bool(self.mail_password.get_secret_value()):
            raise ValueError('SMTP username and password must be configured together.')
        if self.google_enabled and self.public_app_url not in {origin.strip() for origin in self.auth_allowed_origins.split(',')}:
            raise ValueError('Google login requires PUBLIC_APP_URL in AUTH_ALLOWED_ORIGINS.')
        return self

    @property
    def google_enabled(self) -> bool:
        return bool(self.google_client_id.strip() and self.google_client_secret.get_secret_value().strip())

    @property
    def database_url(self) -> URL:
        return URL.create(
            "postgresql+psycopg",
            username=self.postgres_user,
            password=self.postgres_password.get_secret_value(),
            host=self.postgres_host,
            port=self.postgres_port,
            database=self.postgres_db,
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
