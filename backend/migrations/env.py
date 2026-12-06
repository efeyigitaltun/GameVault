from alembic import context

from app.config import get_settings
from app.database import Base, get_engine
from app import models  # Registers the mapped tables in Base.metadata.
from app import auth_models
from app import personal_models
from app import character_ai_models
from app import game_list_models

config = context.config
target_metadata = Base.metadata


def run_with_connection(connection):
    context.configure(connection=connection, target_metadata=target_metadata)
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    context.configure(
        url=get_settings().database_url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()
elif connection := config.attributes.get("connection"):
    run_with_connection(connection)
else:
    with get_engine().connect() as connection:
        run_with_connection(connection)
