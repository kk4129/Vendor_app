"""
Alembic async environment configuration.
"""

from logging.config import fileConfig
from alembic import context
from sqlalchemy.ext.asyncio import create_async_engine, AsyncEngine
from sqlalchemy import pool
import asyncio
import sys
from pathlib import Path

# Add parent directory to path
sys.path.append(str(Path(__file__).resolve().parents[1]))

# Import Base and all models
from app.core.config import settings
from app.db.base import Base
from app.models.customer import Customer
from app.models.user import User
from app.models.restaurant import Restaurant
from app.models.menu import MenuCategory, MenuItem
from app.models.order import Order, OrderItem


config = context.config

# Build async URL from sync URL
ASYNC_DB_URL = settings.SYNC_DATABASE_URL.replace(
    "postgresql://", "postgresql+asyncpg://"
)
config.set_main_option("sqlalchemy.url", ASYNC_DB_URL)

# Logging
if config.config_file_name:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline():
    """Offline migrations."""
    context.configure(
        url=ASYNC_DB_URL,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


async def run_migrations_online():
    """Online async migrations."""
    engine: AsyncEngine = create_async_engine(
        ASYNC_DB_URL, poolclass=pool.NullPool
    )

    async with engine.connect() as connection:

        def sync_migrations(sync_conn):
            context.configure(
                connection=sync_conn,
                target_metadata=target_metadata,
            )
            with context.begin_transaction():
                context.run_migrations()

        await connection.run_sync(sync_migrations)


def run_online():
    asyncio.run(run_migrations_online())


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_online()