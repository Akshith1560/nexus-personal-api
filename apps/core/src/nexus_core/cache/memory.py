import math
from collections import deque
from time import monotonic

from cachetools import TLRUCache, TTLCache


class MemoryCache:
    def __init__(self, namespace: str = "nexus") -> None:
        cleaned = namespace.strip().rstrip(":")
        if not cleaned:
            raise ValueError("Cache namespace must not be empty")
        self.namespace = cleaned
        self.data: TLRUCache[str, tuple[bytes, int]] = TLRUCache(
            4096, lambda key, item, now: now + item[1], timer=monotonic
        )
        self.windows: TTLCache[str, deque[float]] = TTLCache(10000, 120)

    def _key(self, key: str) -> str:
        return f"{self.namespace}:{key}"

    async def get(self, key: str) -> bytes | None:
        hit = self.data.get(self._key(key))
        return hit[0] if hit else None

    async def set(self, key: str, value: bytes, ttl: int) -> None:
        if ttl <= 0:
            raise ValueError("Positive TTL required")
        self.data[self._key(key)] = (value, ttl)

    async def delete(self, key: str) -> None:
        self.data.pop(self._key(key), None)

    async def set_if_absent(self, key: str, value: bytes, ttl: int) -> bool:
        if ttl <= 0:
            raise ValueError("Positive TTL required")
        full = self._key(key)
        if full in self.data:
            return False
        self.data[full] = (value, ttl)
        return True

    async def rate_limit_hit(
        self, key: str, limit: int, window_seconds: int = 60
    ) -> tuple[bool, int, int]:
        full = self._key(key)
        current = monotonic()
        hits = self.windows.get(full, deque())
        while hits and hits[0] <= current - window_seconds:
            hits.popleft()
        allowed = len(hits) < limit
        if allowed:
            hits.append(current)
            self.windows[full] = hits
        delay = (
            max(1, math.ceil(window_seconds + hits[0] - current))
            if hits
            else window_seconds
        )
        remaining = max(0, limit - len(hits))
        return allowed, remaining, delay

    async def close(self) -> None:
        self.data.clear()
        self.windows.clear()
