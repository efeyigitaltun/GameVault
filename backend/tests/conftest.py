from pathlib import Path
import uuid

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_session
from app.main import create_app
from app.seed import seed_demo


@pytest.fixture(autouse=True)
def prevent_external_verification_mail(monkeypatch):
    # Registration may request an email, but tests must never use real SMTP settings.
    monkeypatch.setattr('app.email_verification.send_mail', lambda *_: None)


@pytest.fixture
def catalog():
    # Every test owns a fresh PostgreSQL schema, never the user's public tables.
    schema = "test_gamevault_" + uuid.uuid4().hex
    admin = create_engine(get_settings().database_url)
    with admin.begin() as connection:
        connection.execute(text(f'CREATE SCHEMA "{schema}"'))
    engine = create_engine(get_settings().database_url, connect_args={"options": f"-csearch_path={schema}"})
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    try:
        with engine.begin() as connection:
            config.attributes["connection"] = connection
            command.upgrade(config, "head")
        with Session(engine) as session, session.begin():
            seed_demo(session)
        app = create_app()

        def session_override():
            with Session(engine) as session:
                yield session

        app.dependency_overrides[get_session] = session_override
        with TestClient(app) as client:
            yield client, engine, config
    finally:
        engine.dispose()
        with admin.begin() as connection:
            connection.execute(text(f'DROP SCHEMA "{schema}" CASCADE'))
        admin.dispose()
