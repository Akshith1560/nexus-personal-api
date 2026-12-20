from asyncio import Lock
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import AsyncConnection

from .models import metadata
from .seed import seed
from .sql import SQLStore


class MemoryStore(SQLStore):
    """Serialize transactions sharing SQLite's single in-memory connection."""

    def __init__(self) -> None:
        super().__init__("sqlite+aiosqlite:///:memory:")
        self.lock = Lock()

    @asynccontextmanager
    async def transaction(self) -> AsyncIterator[AsyncConnection]:
        async with self.lock, super().transaction() as conn:
            yield conn

    async def start(self) -> None:
        async with self.transaction() as conn:
            await conn.run_sync(metadata.create_all)
        await seed(self)
