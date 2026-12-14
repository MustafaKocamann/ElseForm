from alembic import context

from app.database import open_engine
from app.models import Base


def run_migrations() -> None:
    if context.is_offline_mode():
        context.configure(
            dialect_name="postgresql", literal_binds=True, target_metadata=Base.metadata
        )
        with context.begin_transaction():
            context.run_migrations()
        return

    engine = open_engine()
    try:
        with engine.connect() as connection:
            context.configure(connection=connection, target_metadata=Base.metadata)
            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()


run_migrations()
