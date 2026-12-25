from ..config import Settings
from .base import Cache
from .memory import MemoryCache
from .redis import RedisCache


def cache(settings: Settings) -> Cache:
    return (
        MemoryCache(namespace=settings.cache_namespace)
        if settings.cache_mode == "memory"
        else RedisCache(settings.redis_url, namespace=settings.cache_namespace)
    )
