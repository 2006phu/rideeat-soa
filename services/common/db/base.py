"""OOP Database Manager and Base ORM Entity Classes."""

import os
import re
import uuid
from datetime import datetime, timezone
from typing import Any, AsyncGenerator, Dict, Optional

from sqlalchemy import DateTime, String, text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

_SERVICE_SCHEMA_MAP: Dict[str, str] = {
    "auth-service": "auth_schema",
    "user-service": "user_schema",
    "ride-service": "ride_schema",
    "food-service": "food_schema",
    "payment-service": "payment_schema",
    "rating-service": "rating_schema",
    "promo-service": "promo_schema",
    "notification-service": "notification_schema",
}


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class BaseORMModel(DeclarativeBase):
    """Abstract base declarative model for all SQLAlchemy entities."""

    id: Mapped[str] = mapped_column(
        String(64),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )

    def to_dict(self) -> Dict[str, Any]:
        """Serialize ORM entity attributes to dictionary."""
        return {col.name: getattr(self, col.name) for col in self.__table__.columns}


class TimestampMixin:
    """Mixin encapsulating creation and modification timestamps."""

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
        nullable=False,
    )


class DatabaseManager:
    """Encapsulates async SQLAlchemy engine, per-service schema isolation, and session lifecycle."""

    def __init__(
        self,
        database_url: str,
        echo: bool = False,
        schema: Optional[str] = None,
    ) -> None:
        if database_url.startswith("postgresql://"):
            database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
        elif database_url.startswith("postgres://"):
            database_url = database_url.replace("postgres://", "postgresql+asyncpg://", 1)

        self._database_url = database_url
        self._schema: Optional[str] = None

        if database_url.startswith("sqlite"):
            connect_args: Dict[str, Any] = {"check_same_thread": False}
        else:
            connect_args = {}
            resolved_schema = (
                schema
                or os.getenv("DB_SCHEMA")
                or _SERVICE_SCHEMA_MAP.get(os.getenv("SERVICE_NAME", ""))
            )
            if resolved_schema and re.match(r"^[a-zA-Z_][a-zA-Z0-9_]*$", resolved_schema):
                self._schema = resolved_schema
                connect_args["server_settings"] = {"search_path": resolved_schema}

        self._engine: AsyncEngine = create_async_engine(
            database_url,
            echo=echo,
            future=True,
            connect_args=connect_args,
        )
        self._session_factory: async_sessionmaker[AsyncSession] = async_sessionmaker(
            bind=self._engine,
            class_=AsyncSession,
            expire_on_commit=False,
            autoflush=False,
        )

    @property
    def engine(self) -> AsyncEngine:
        return self._engine

    @property
    def schema(self) -> Optional[str]:
        return self._schema

    async def create_tables(self) -> None:
        """Create service schema (if PostgreSQL) and all registered ORM tables if they do not exist."""
        async with self._engine.begin() as conn:
            if self._schema:
                await conn.execute(text(f'CREATE SCHEMA IF NOT EXISTS "{self._schema}"'))
                await conn.execute(text(f'SET search_path TO "{self._schema}"'))
            await conn.run_sync(BaseORMModel.metadata.create_all)

    async def dispose(self) -> None:
        """Dispose database engine connection pool."""
        await self._engine.dispose()

    async def get_session(self) -> AsyncGenerator[AsyncSession, None]:
        """FastAPI dependency generator yielding an AsyncSession."""
        async with self._session_factory() as session:
            try:
                yield session
            except Exception:
                await session.rollback()
                raise
            finally:
                await session.close()
