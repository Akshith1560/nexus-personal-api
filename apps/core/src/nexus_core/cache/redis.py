import math
import time
from typing import Any
from uuid import uuid4

from redis.asyncio import Redis

# Atomic sliding-window rate limiter executed server-side in Redis.
# KEYS[1] = sorted set key
# ARGV[1] = now_ms, ARGV[2] = window_ms, ARGV[3] = limit, ARGV[4] = unique member
_RATE_LIMIT_LUA = """
local key = KEYS[1]
local now_ms = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]

redis.call('ZREMRANGEBYSCORE', key, '-inf', now_ms - window_ms)
local count = redis.call('ZCARD', key)
local allowed = 0
if count < limit then
    redis.call('ZADD', key, now_ms, member)
    count = count + 1
    allowed = 1
end
redis.call('PEXPIRE', key, window_ms + 1000)

local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
local delay_ms = window_ms
if #oldest >= 2 then
    delay_ms = window_ms - (now_ms - tonumber(oldest[2]))
    if delay_ms < 1000 then
        delay_ms = 1000
    end
end
return {allowed, math.max(0, limit - count), delay_ms}
"""


class RedisCache:
    def __init__(self, url: str, namespace: str = "nexus") -> None:
        cleaned = namespace.strip().rstrip(":")
        if not cleaned:
            raise ValueError("Cache namespace must not be empty")
        self.namespace = cleaned
        self.client: Any = Redis.from_url(url, socket_timeout=4)

    def _key(self, key: str) -> str:
        return f"{self.namespace}:{key}"

    async def get(self, key: str) -> bytes | None:
        result = await self.client.get(self._key(key))
        if result is None:
            return None
        return result.encode() if isinstance(result, str) else bytes(result)

    async def set(self, key: str, value: bytes, ttl: int) -> None:
        if ttl <= 0:
            raise ValueError("Positive TTL required")
        await self.client.set(self._key(key), value, ex=ttl)

    async def delete(self, key: str) -> None:
        await self.client.delete(self._key(key))

    async def set_if_absent(self, key: str, value: bytes, ttl: int) -> bool:
        if ttl <= 0:
            raise ValueError("Positive TTL required")
        result = await self.client.set(self._key(key), value, ex=ttl, nx=True)
        return bool(result)

    async def rate_limit_hit(
        self, key: str, limit: int, window_seconds: int = 60
    ) -> tuple[bool, int, int]:
        now_ms = int(time.time() * 1000)
        window_ms = window_seconds * 1000
        member = f"{now_ms}:{uuid4().hex}"
        raw = await self.client.eval(
            _RATE_LIMIT_LUA, 1, self._key(key), now_ms, window_ms, limit, member
        )
        allowed = bool(int(raw[0]))
        remaining = int(raw[1])
        delay_seconds = max(1, math.ceil(int(raw[2]) / 1000))
        return allowed, remaining, delay_seconds

    async def close(self) -> None:
        await self.client.aclose()
