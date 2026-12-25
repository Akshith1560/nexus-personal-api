import asyncio
import os
from secrets import token_urlsafe
from typing import Any
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from nexus_core.cache.memory import MemoryCache
from nexus_core.cache.redis import RedisCache
from nexus_core.config import Settings
from nexus_core.main import create_app


def _make_cache(namespace: str) -> RedisCache | MemoryCache:
    return (
        RedisCache(os.environ["REDIS_URL"], namespace=namespace)
        if os.getenv("CACHE_MODE") == "redis" and os.getenv("REDIS_URL")
        else MemoryCache(namespace=namespace)
    )


@pytest.mark.asyncio
async def test_atomic_rate_limit_concurrency_window() -> None:
    cache = _make_cache(f"nexus-rl-{uuid4().hex[:10]}")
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
async def test_rate_limit_window_expiry_allows_fresh_requests() -> None:
    """Verify sliding-window counters expire cleanly after window_seconds."""
    cache = _make_cache(f"nexus-exp-{uuid4().hex[:10]}")
    key = f"rl:expiry:{token_urlsafe(8)}"
    try:
        ok1, rem1, _ = await cache.rate_limit_hit(key, limit=1, window_seconds=1)
        ok2, rem2, delay2 = await cache.rate_limit_hit(key, limit=1, window_seconds=1)
        assert (ok1, rem1) == (True, 0)
        assert (ok2, rem2) == (False, 0)
        assert delay2 >= 1

        await asyncio.sleep(1.15)

        ok3, rem3, _ = await cache.rate_limit_hit(key, limit=1, window_seconds=1)
        assert (ok3, rem3) == (True, 0)
    finally:
        await cache.close()


@pytest.mark.asyncio
async def test_cross_instance_namespace_isolation_and_restart_persistence() -> None:
    """Verify shared namespace enforces limits across restarts while distinct namespaces stay isolated."""
    shared_ns = f"nexus-shared-{uuid4().hex[:10]}"
    isolated_ns = f"nexus-isolated-{uuid4().hex[:10]}"
    use_redis = os.getenv("CACHE_MODE") == "redis" and bool(os.getenv("REDIS_URL"))
    cache_mode = "redis" if use_redis else "memory"
    redis_url = os.getenv("REDIS_URL", "") if use_redis else ""

    # When running in memory mode (unit tests), pass a shared MemoryCache instance
    # to simulate shared Redis across restarts; in Redis mode, let lifespan create fresh RedisCache!
    shared_mem = MemoryCache(namespace=shared_ns)

    s_shared = Settings(
        storage_mode=os.getenv("STORAGE_MODE", "memory"),  # type: ignore[arg-type]
        database_url=os.getenv("DATABASE_URL", ""),
        cache_mode=cache_mode,  # type: ignore[arg-type]
        redis_url=redis_url,
        cache_namespace=shared_ns,
        rate_limit_rpm=2,
    )
    s_isolated = Settings(
        storage_mode=os.getenv("STORAGE_MODE", "memory"),  # type: ignore[arg-type]
        database_url=os.getenv("DATABASE_URL", ""),
        cache_mode=cache_mode,  # type: ignore[arg-type]
        redis_url=redis_url,
        cache_namespace=isolated_ns,
        rate_limit_rpm=2,
    )

    # Instance 1 consumes 2/2 requests then shuts down (simulated restart)
    app1 = create_app(s_shared)
    async with app1.router.lifespan_context(app1):
        if not use_redis:
            app1.state.cache = shared_mem
        async with AsyncClient(
            transport=ASGITransport(app=app1), base_url="http://test"
        ) as c1:
            assert (await c1.get("/health")).status_code == 200
            assert (await c1.get("/health")).status_code == 200

    # Instance 2 starts fresh on the SAME namespace -> must immediately enforce 429
    app2 = create_app(s_shared)
    async with app2.router.lifespan_context(app2):
        if not use_redis:
            app2.state.cache = shared_mem
        async with AsyncClient(
            transport=ASGITransport(app=app2), base_url="http://test"
        ) as c2:
            blocked = await c2.get("/health")
            assert blocked.status_code == 429
            assert int(blocked.headers["retry-after"]) >= 1

    # Instance 3 on a DIFFERENT namespace -> completely isolated, returns 200
    app3 = create_app(s_isolated)
    async with (
        app3.router.lifespan_context(app3),
        AsyncClient(transport=ASGITransport(app=app3), base_url="http://test") as c3,
    ):
        assert (await c3.get("/health")).status_code == 200

    await shared_mem.close()


@pytest.mark.asyncio
async def test_durable_idempotency_across_app_instances() -> None:
    """Verify idempotency replays across independent app instances sharing a cache."""
    ns = f"nexus-idem-{uuid4().hex[:10]}"
    shared_cache = _make_cache(ns)
    master = "m" * 40
    settings = Settings(
        storage_mode=os.getenv("STORAGE_MODE", "memory"),  # type: ignore[arg-type]
        database_url=os.getenv("DATABASE_URL", ""),
        cache_mode="memory",
        cache_namespace=ns,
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

    rc = RedisCache("redis://127.0.0.1:6379/0", namespace="custom-ns")
    rc.client = FakeRedisClient()

    assert await rc.set_if_absent("idem:lock:1", b"1", 30) is True
    assert calls[-1][0] == "set"
    assert calls[-1][1] == ("custom-ns:idem:lock:1", b"1")
    assert calls[-1][2] == {"ex": 30, "nx": True}

    allowed, remaining, delay = await rc.rate_limit_hit("rl:ip:1.2.3.4", 5, 60)
    assert (allowed, remaining, delay) == (True, 4, 60)
    assert calls[-1][0] == "eval"
    assert calls[-1][1][1] == 1
    assert calls[-1][1][2] == "custom-ns:rl:ip:1.2.3.4"

    await rc.delete("idem:lock:1")
    assert calls[-1][0] == "delete"
    assert calls[-1][1] == ("custom-ns:idem:lock:1",)
    await rc.close()
