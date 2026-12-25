import asyncio
import os
from secrets import token_urlsafe
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient

from nexus_core.cache.memory import MemoryCache
from nexus_core.cache.redis import RedisCache
from nexus_core.config import Settings
from nexus_core.main import create_app


@pytest.mark.asyncio
async def test_atomic_rate_limit_concurrency_window() -> None:
    cache = (
        RedisCache(os.environ["REDIS_URL"])
        if os.getenv("CACHE_MODE") == "redis" and os.getenv("REDIS_URL")
        else MemoryCache()
    )
    key = f"rl:burst:{token_urlsafe(8)}"
    try:
        results = await asyncio.gather(
            *[cache.rate_limit_hit(key, limit=5, window_seconds=60) for _ in range(12)]
        )
        allowed_count = sum(1 for allowed, _, _ in results if allowed)
        denied_count = sum(1 for allowed, _, _ in results if not allowed)
        assert allowed_count == 5
        assert denied_count == 7
        for allowed, remaining, delay in results:
            assert delay >= 1
            if not allowed:
                assert remaining == 0
    finally:
        await cache.close()


@pytest.mark.asyncio
async def test_durable_idempotency_across_app_instances() -> None:
    """Verify idempotency replays across independent app instances sharing a cache."""
    shared_cache = (
        RedisCache(os.environ["REDIS_URL"])
        if os.getenv("CACHE_MODE") == "redis" and os.getenv("REDIS_URL")
        else MemoryCache()
    )
    master = "m" * 40
    settings = Settings(
        storage_mode=os.getenv("STORAGE_MODE", "memory"),  # type: ignore[arg-type]
        database_url=os.getenv("DATABASE_URL", ""),
        cache_mode="memory",
        master_api_key=master,
    )
    app1 = create_app(settings)
    app2 = create_app(settings)
    idem_key = f"durable-{token_urlsafe(8)}"
    headers = {"X-API-Key": master, "Idempotency-Key": idem_key}

    try:
        async with (
            app1.router.lifespan_context(app1),
            app2.router.lifespan_context(app2),
        ):
            app1.state.cache = shared_cache
            app1.state.replay.bind(shared_cache)
            app2.state.cache = shared_cache
            app2.state.replay.bind(shared_cache)

            async with (
                AsyncClient(
                    transport=ASGITransport(app=app1), base_url="http://test"
                ) as c1,
                AsyncClient(
                    transport=ASGITransport(app=app2), base_url="http://test"
                ) as c2,
            ):
                first = await c1.post(
                    "/v1/catalog",
                    headers=headers,
                    json={"title": "Durable Item", "domain": "books"},
                )
                assert first.status_code == 201
                assert "x-idempotent-replay" not in first.headers

                # Replay against a completely separate app instance
                replay = await c2.post(
                    "/v1/catalog",
                    headers=headers,
                    json={"title": "Durable Item", "domain": "books"},
                )
                assert replay.status_code == 201
                assert replay.headers["x-idempotent-replay"] == "true"
                assert replay.json()["data"]["id"] == first.json()["data"]["id"]

                # Reusing key with mutated payload fails with 409 on App 2
                conflict = await c2.post(
                    "/v1/catalog",
                    headers=headers,
                    json={"title": "Mutated Item", "domain": "books"},
                )
                assert conflict.status_code == 409
    finally:
        await shared_cache.close()


@pytest.mark.asyncio
async def test_redis_cache_lua_and_set_nx_contract() -> None:
    """Verify RedisCache delegates rate limits to atomic Lua and locks to SET NX EX."""
    calls: list[tuple[str, tuple[Any, ...], dict[str, Any]]] = []

    class FakeRedisClient:
        async def set(self, *args: Any, **kwargs: Any) -> bool:
            calls.append(("set", args, kwargs))
            return True

        async def delete(self, *args: Any) -> int:
            calls.append(("delete", args, {}))
            return 1

        async def eval(self, *args: Any) -> list[int]:
            calls.append(("eval", args, {}))
            return [1, 4, 59500]

        async def aclose(self) -> None:
            return None

    rc = RedisCache("redis://127.0.0.1:6379/0")
    rc.client = FakeRedisClient()

    assert await rc.set_if_absent("idem:lock:1", b"1", 30) is True
    assert calls[-1][0] == "set"
    assert calls[-1][1] == ("nexus:idem:lock:1", b"1")
    assert calls[-1][2] == {"ex": 30, "nx": True}

    allowed, remaining, delay = await rc.rate_limit_hit("rl:ip:1.2.3.4", 5, 60)
    assert (allowed, remaining, delay) == (True, 4, 60)
    assert calls[-1][0] == "eval"
    assert calls[-1][1][1] == 1
    assert calls[-1][1][2] == "nexus:rl:ip:1.2.3.4"

    await rc.delete("idem:lock:1")
    assert calls[-1][0] == "delete"
    assert calls[-1][1] == ("nexus:idem:lock:1",)
    await rc.close()
