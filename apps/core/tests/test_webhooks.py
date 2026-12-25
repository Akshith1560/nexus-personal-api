import asyncio
import os
from datetime import timedelta
from secrets import token_urlsafe

import pytest
from aiohttp import web
from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine

from nexus_core.config import Settings
from nexus_core.main import create_app
from nexus_core.modules.webhooks.crypto import (
    decrypt_secret,
    encrypt_secret,
    verify_signature,
)
from nexus_core.modules.webhooks.outbox import dispatch_pending
from nexus_core.storage.models import metadata, now, webhook_deliveries, webhooks


def test_webhook_secret_encryption_roundtrip_and_tamper_detection() -> None:
    key = b"k" * 48
    secret = "whsec_" + token_urlsafe(32)
    c1 = encrypt_secret(secret, key)
    c2 = encrypt_secret(secret, key)
    assert c1.startswith("v1:")
    assert c1 != c2  # fresh random nonce each time
    assert secret not in c1
    assert decrypt_secret(c1, key) == secret
    assert decrypt_secret(c2, key) == secret

    # Wrong key fails authentication
    with pytest.raises(ValueError, match="authentication failed"):
        decrypt_secret(c1, b"x" * 48)

    # Tampered ciphertext fails authentication
    tampered = c1[:-2] + ("AA" if not c1.endswith("AA") else "BB")
    with pytest.raises(ValueError):
        decrypt_secret(tampered, key)


def test_production_forbids_loopback_webhook_opt_in() -> None:
    with pytest.raises(ValueError, match="WEBHOOK_ALLOW_LOOPBACK_FOR_TESTS"):
        Settings(
            environment="production",
            storage_mode="sqlite",
            database_url="sqlite+aiosqlite:///prod.db",
            jwt_secret="j" * 48,
            cors_origins=["https://nexus.example.com"],
            webhook_allow_loopback_for_tests=True,
        )


def test_webhook_ssrf_registration_blocks_private_and_metadata_targets() -> None:
    master = "m" * 40
    app = create_app(
        Settings(
            storage_mode="memory",
            cache_mode="memory",
            master_api_key=master,
        )
    )
    headers = {"X-API-Key": master}
    blocked_urls = [
        "http://127.0.0.1:8000/hook",
        "http://localhost/hook",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.5/internal",
        "http://[::1]/hook",
        "https://user:pass@example.com/hook",
        "https://example.com:8443/hook",
        "ftp://example.com/hook",
    ]
    with TestClient(app) as client:
        for bad_url in blocked_urls:
            res = client.post(
                "/v1/system/webhooks",
                headers=headers,
                json={"name": "bad", "target_url": bad_url, "events": ["*"]},
            )
            assert res.status_code == 422, bad_url


@pytest.mark.asyncio
async def test_transactional_outbox_hmac_signing_retry_and_ssrf_dispatch_guard() -> (
    None
):
    received: list[dict[str, object]] = []
    fail_first = {"fail": True}

    async def handle_hook(request: web.Request) -> web.Response:
        body = await request.read()
        received.append(
            {
                "event": request.headers.get("X-Nexus-Event"),
                "delivery": request.headers.get("X-Nexus-Delivery"),
                "timestamp": request.headers.get("X-Nexus-Timestamp"),
                "signature": request.headers.get("X-Nexus-Signature-256"),
                "body": body,
            }
        )
        if fail_first["fail"]:
            fail_first["fail"] = False
            return web.Response(status=500, text="temporary error")
        return web.Response(status=200, text="ok")

    server_app = web.Application()
    server_app.router.add_post("/receiver", handle_hook)
    runner = web.AppRunner(server_app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    port = site._server.sockets[0].getsockname()[1]  # type: ignore[union-attr]
    target_url = f"http://127.0.0.1:{port}/receiver"

    master = "m" * 40
    settings = Settings(
        storage_mode=os.getenv("STORAGE_MODE", "memory"),  # type: ignore[arg-type]
        database_url=os.getenv("DATABASE_URL", ""),
        cache_mode="memory",
        master_api_key=master,
        webhook_encryption_key="w" * 48,
        webhook_allow_loopback_for_tests=True,
    )
    app = create_app(settings)
    headers = {"X-API-Key": master}

    try:
        async with app.router.lifespan_context(app):
            transport = ASGITransport(app=app)
            async with AsyncClient(
                transport=transport, base_url="http://test"
            ) as client:
                # 1. Create webhook and verify one-time secret exposure
                created = await client.post(
                    "/v1/system/webhooks",
                    headers={**headers, "Idempotency-Key": f"wh-{token_urlsafe(8)}"},
                    json={
                        "name": "Local Receiver",
                        "target_url": target_url,
                        "events": ["profile.status.updated", "catalog.item.completed"],
                    },
                )
                assert created.status_code == 201
                hook = created.json()["data"]
                raw_secret = hook["secret"]
                assert raw_secret.startswith("whsec_")

                # Listing never exposes secret or ciphertext
                listed = await client.get("/v1/system/webhooks", headers=headers)
                assert listed.status_code == 200
                assert raw_secret not in listed.text
                assert "secret_ciphertext" not in listed.text

                # DB row stores encrypted v1: ciphertext, never plaintext
                async with app.state.store.transaction() as conn:
                    db_row = (
                        (
                            await conn.execute(
                                select(webhooks).where(webhooks.c.id == hook["id"])
                            )
                        )
                        .mappings()
                        .one()
                    )
                    assert db_row["secret_ciphertext"].startswith("v1:")
                    assert raw_secret not in db_row["secret_ciphertext"]

                # 2. Trigger transactional outbox via profile status update
                status_res = await client.put(
                    "/v1/profile/status",
                    headers=headers,
                    json={"state": "building", "message": "Testing outbox"},
                )
                assert status_res.status_code == 200

                # 3. First dispatch fails with HTTP 500 and schedules backoff retry
                d1 = await client.post(
                    "/v1/system/webhooks/dispatch",
                    headers=headers,
                    json={"limit": 10},
                )
                assert d1.status_code == 200
                assert d1.json()["data"]["failed"] == 1
                assert d1.json()["data"]["delivered"] == 0
                assert len(received) == 1

                # Make retry due immediately for deterministic test
                async with app.state.store.transaction() as conn:
                    await conn.execute(
                        webhook_deliveries.update()
                        .where(webhook_deliveries.c.webhook_id == hook["id"])
                        .values(next_retry_at=now() - timedelta(seconds=5))
                    )

                # 4. Second dispatch succeeds with HTTP 200 and valid HMAC-SHA256 signature
                d2 = await client.post(
                    "/v1/system/webhooks/dispatch",
                    headers=headers,
                    json={"limit": 10},
                )
                assert d2.status_code == 200
                assert d2.json()["data"]["delivered"] == 1
                assert len(received) == 2

                delivered_req = received[-1]
                assert delivered_req["event"] == "profile.status.updated"
                assert verify_signature(
                    raw_secret,
                    int(str(delivered_req["timestamp"])),
                    bytes(delivered_req["body"]),  # type: ignore[arg-type]
                    str(delivered_req["signature"]),
                )

                # 5. Enqueue a test event and verify dispatch-time SSRF guard blocks
                # loopback when webhook_allow_loopback_for_tests=False!
                test_q = await client.post(
                    f"/v1/system/webhooks/{hook['id']}/test",
                    headers=headers,
                )
                assert test_q.status_code == 201
                strict_settings = Settings(
                    storage_mode=settings.storage_mode,
                    database_url=settings.database_url,
                    cache_mode="memory",
                    master_api_key=master,
                    webhook_encryption_key="w" * 48,
                    webhook_allow_loopback_for_tests=False,
                )
                blocked_stats = await dispatch_pending(app.state.store, strict_settings)
                assert blocked_stats["blocked"] == 1
                assert blocked_stats["delivered"] == 0
                assert len(received) == 2  # zero additional hits on local server

                # Cleanup webhook
                deleted = await client.delete(
                    f"/v1/system/webhooks/{hook['id']}", headers=headers
                )
                assert deleted.status_code == 200
    finally:
        await runner.cleanup()


@pytest.mark.asyncio
async def test_webhook_bounded_retry_exhaustion_and_restart_recovery(
    tmp_path: os.PathLike[str],
) -> None:
    """Verify bounded retry exhaustion and outbox survival across worker restarts."""
    hits = {"count": 0}
    mode = {"status": 503}

    async def handle_hook(request: web.Request) -> web.Response:
        hits["count"] += 1
        return web.Response(status=mode["status"], text="test")

    server_app = web.Application()
    server_app.router.add_post("/hook", handle_hook)
    runner = web.AppRunner(server_app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    port = site._server.sockets[0].getsockname()[1]  # type: ignore[union-attr]
    target_url = f"http://127.0.0.1:{port}/hook"

    db_file = os.path.join(os.fspath(tmp_path), "webhook_restart.db")
    init_engine = create_async_engine(f"sqlite+aiosqlite:///{db_file}")
    async with init_engine.begin() as conn:
        await conn.run_sync(metadata.create_all)
    await init_engine.dispose()
    master = "m" * 40
    settings = Settings(
        storage_mode="sqlite",
        database_url=f"sqlite+aiosqlite:///{db_file}",
        cache_mode="memory",
        master_api_key=master,
        webhook_encryption_key="w" * 48,
        webhook_allow_loopback_for_tests=True,
        webhook_max_attempts=2,
    )
    headers = {"X-API-Key": master}

    try:
        # Phase 1: create webhook & enqueue test event, then shut down app (simulated restart)
        app1 = create_app(settings)
        async with (
            app1.router.lifespan_context(app1),
            AsyncClient(
                transport=ASGITransport(app=app1), base_url="http://test"
            ) as c1,
        ):
            created = await c1.post(
                "/v1/system/webhooks",
                headers=headers,
                json={
                    "name": "Restart Hook",
                    "target_url": target_url,
                    "events": ["*"],
                },
            )
            assert created.status_code == 201
            hook_id = created.json()["data"]["id"]
            queued = await c1.post(
                f"/v1/system/webhooks/{hook_id}/test", headers=headers
            )
            assert queued.status_code == 201

        # Phase 2: fresh app instance boots against same SQLite DB and exhausts max_attempts=2
        app2 = create_app(settings)
        async with app2.router.lifespan_context(app2):
            for _ in range(2):
                async with app2.state.store.transaction() as conn:
                    await conn.execute(
                        webhook_deliveries.update()
                        .where(webhook_deliveries.c.webhook_id == hook_id)
                        .values(next_retry_at=now() - timedelta(seconds=5))
                    )
                res = await dispatch_pending(app2.state.store, settings)
                assert res["failed"] == 1

            # 3rd dispatch must NOT retry exhausted delivery (bounded retries)
            after_exhaust = await dispatch_pending(app2.state.store, settings)
            assert after_exhaust == {
                "attempted": 0,
                "delivered": 0,
                "failed": 0,
                "blocked": 0,
            }
            assert hits["count"] == 2

            # Queue a fresh event and verify concurrent dispatch_pending does not double-deliver
            mode["status"] = 200
            async with AsyncClient(
                transport=ASGITransport(app=app2), base_url="http://test"
            ) as c2:
                q2 = await c2.post(
                    f"/v1/system/webhooks/{hook_id}/test", headers=headers
                )
                assert q2.status_code == 201

            r1, r2 = await asyncio.gather(
                dispatch_pending(app2.state.store, settings),
                dispatch_pending(app2.state.store, settings),
            )
            assert r1["delivered"] + r2["delivered"] == 1
            assert hits["count"] == 3
    finally:
        await runner.cleanup()
