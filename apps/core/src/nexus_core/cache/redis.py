from redis.asyncio import Redis


class RedisCache:
    def __init__(self, url: str) -> None:
        self.client = Redis.from_url(url, socket_timeout=4)

    async def get(self, key: str) -> bytes | None:
        result = await self.client.get("nexus:" + key)
        return result.encode() if isinstance(result, str) else result

    async def set(self, key: str, value: bytes, ttl: int) -> None:
        if ttl <= 0:
            raise ValueError("Positive TTL required")
        await self.client.set("nexus:" + key, value, ex=ttl)

    async def close(self) -> None:
        await self.client.aclose()
