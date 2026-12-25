from ..config import Settings
from .memory import MemoryStore
from .sql import SQLStore


def storage(settings: Settings) -> SQLStore:
    if settings.storage_mode == "memory":
        return MemoryStore()
    return SQLStore(
        settings.database_url,
        pool_size=settings.db_pool_size,
        max_overflow=settings.db_max_overflow,
        pool_recycle=settings.db_pool_recycle,
    )
