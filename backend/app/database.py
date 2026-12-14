from sqlalchemy import Engine, create_engine

from app.config import database_url


def open_engine() -> Engine:
    return create_engine(
        database_url(), connect_args={"connect_timeout": 3}, hide_parameters=True
    )
