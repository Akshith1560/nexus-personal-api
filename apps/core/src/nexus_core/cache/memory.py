from time import monotonic

from cachetools import TLRUCache


class MemoryCache:
    def __init__(self) -> None:
        self.data: TLRUCache[str, tuple[bytes, int]] = TLRUCache(
            4096, lambda key, item, now: now + item[1], timer=monotonic
        )

    async def get(self, key: str) -> bytes | None:
        hit = self.data.get(key)
        return hit[0] if hit else None

    async def set(self, key: str, value: bytes, ttl: int) -> None:
        if ttl <= 0:
            raise ValueError("Positive TTL required")
        self.data[key] = (value, ttl)

    async def close(self) -> None:
        self.data.clear()
