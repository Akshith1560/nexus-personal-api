from ..config import Settings
from .memory import MemoryStore
from .sql import SQLStore


def storage(settings: Settings) -> SQLStore:
    if settings.storage_mode == "memory":
        return MemoryStore()
    return SQLStore(settings.database_url)
