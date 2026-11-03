from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr, model_validator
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
    auth_allowed_origins: str = "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8765,http://localhost:8765"

    @model_validator(mode="after")
    def require_production_https(self):
        if self.app_env != "development":
            if not self.auth_cookie_secure or any(not origin.strip().startswith("https://") for origin in self.auth_allowed_origins.split(",")):
                raise ValueError("Non-development authentication requires Secure cookies and HTTPS origins.")
        return self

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
