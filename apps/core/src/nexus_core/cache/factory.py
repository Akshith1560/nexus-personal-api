from ..config import Settings
from .base import Cache
from .memory import MemoryCache
from .redis import RedisCache


def cache(settings: Settings) -> Cache:
    return (
        MemoryCache()
        if settings.cache_mode == "memory"
        else RedisCache(settings.redis_url)
    )
