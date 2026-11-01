"""Run browser tests against a disposable PostgreSQL schema."""
import os
from pathlib import Path
import re
import sys

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session
import uvicorn

from app.config import get_settings
from app.database import get_session
from app.main import create_app
from app.seed import seed_demo


def checked_schema(value: str) -> str:
    if not re.fullmatch(r"test_gamevault_[a-f0-9]{32}", value):
        raise ValueError("Only a generated test schema is allowed.")
    return value


def cleanup(schema: str):
    schema = checked_schema(schema)
    engine = create_engine(get_settings().database_url)
    try:
        with engine.begin() as connection:
            connection.execute(text("SET LOCAL lock_timeout = '5s'"))
            connection.execute(text(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE'))
    finally:
        engine.dispose()


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "cleanup":
        cleanup(sys.argv[2])
        return
    schema = checked_schema(os.environ["GAMEVAULT_E2E_SCHEMA"])
    admin = create_engine(get_settings().database_url)
    with admin.begin() as connection:
        connection.execute(text(f'CREATE SCHEMA "{schema}"'))
    admin.dispose()
    engine = create_engine(get_settings().database_url, connect_args={"options": f"-csearch_path={schema}"})
    try:
        config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
        with engine.begin() as connection:
            config.attributes["connection"] = connection
            command.upgrade(config, "head")
        with Session(engine) as session, session.begin():
            seed_demo(session)
        app = create_app()

        def test_session():
            with Session(engine) as session:
                yield session

        app.dependency_overrides[get_session] = test_session
        uvicorn.run(app, host="127.0.0.1", port=8766, proxy_headers=False)
    finally:
        engine.dispose()
        cleanup(schema)


if __name__ == "__main__":
    main()
