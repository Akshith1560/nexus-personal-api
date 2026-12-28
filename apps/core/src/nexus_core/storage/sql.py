from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import event, select
from sqlalchemy.ext.asyncio import AsyncConnection, create_async_engine

from .base import Row
from .models import metadata, now


class SQLStore:
    def __init__(
        self,
        url: str,
        *,
        pool_size: int = 5,
        max_overflow: int = 10,
        pool_recycle: int = 300,
    ) -> None:
        kwargs: dict[str, Any] = {"pool_pre_ping": True, "hide_parameters": True}
        if not url.startswith("sqlite"):
            kwargs.update(
                pool_size=pool_size,
                max_overflow=max_overflow,
                pool_recycle=pool_recycle,
            )
        self.engine = create_async_engine(url, **kwargs)
        if self.engine.dialect.name == "sqlite":

            @event.listens_for(self.engine.sync_engine, "connect")
            def configure(db: Any, record: Any) -> None:
                db.execute("PRAGMA foreign_keys=ON")
                db.execute("PRAGMA journal_mode=WAL")

    @asynccontextmanager
    async def transaction(self) -> AsyncIterator[AsyncConnection]:
        async with self.engine.begin() as conn:
            yield conn

    async def start(self) -> None:
        await self.check()

    async def check(self) -> None:
        async with self.transaction() as conn:
            await conn.execute(select(metadata.tables["profile_config"].c.id).limit(1))

    async def close(self) -> None:
        await self.engine.dispose()

    async def _row(self, stmt: Any) -> Row | None:
        async with self.transaction() as conn:
            result = (await conn.execute(stmt)).mappings().one_or_none()
            if result is None:
                return None
            return {
                str(k): v.replace(tzinfo=UTC)
                if isinstance(v, datetime) and v.tzinfo is None
                else v
                for k, v in result.items()
            }

    async def create(self, table: str, values: Row) -> Row:
        t = metadata.tables[table]
        row = await self._row(t.insert().values(**values).returning(t))
        if row is None:
            raise RuntimeError("Insert returned no row")
        return row

    async def get(self, table: str, key: str) -> Row | None:
        t = metadata.tables[table]
        return await self._row(select(t).where(t.c.id == key, t.c.deleted_at.is_(None)))

    async def update(self, table: str, key: str, values: Row) -> Row | None:
        if values.keys() & {"id", "created_at", "updated_at", "deleted_at"}:
            raise ValueError("Reserved column")
        t = metadata.tables[table]
        return await self._row(
            t.update()
            .where(t.c.id == key, t.c.deleted_at.is_(None))
            .values(**values)
            .returning(t)
        )

    async def delete(self, table: str, key: str) -> bool:
        t = metadata.tables[table]
        return (
            await self._row(
                t.update()
                .where(t.c.id == key, t.c.deleted_at.is_(None))
                .values(deleted_at=now())
                .returning(t)
            )
            is not None
        )
