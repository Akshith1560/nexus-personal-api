import pytest
from httpx import ASGITransport, AsyncClient

from nexus_core.config import Settings
from nexus_core.main import create_app


@pytest.mark.anyio
async def test_ai_providers_discovery_and_mock_labeling():
    app = create_app(Settings(ai_provider="mock", master_api_key="a" * 32))
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac,
    ):
        headers = {"X-API-Key": "a" * 32}
        res = await ac.get("/v1/ai/providers", headers=headers)
        assert res.status_code == 200
        data = res.json()["data"]
        assert data["active_provider"] == "mock"
        assert data["is_mock"] is True
        assert data["live_configured"] is False
        ids = {p["id"] for p in data["providers"]}
        assert {"mock", "ollama", "openai"}.issubset(ids)

        comp = await ac.post(
            "/v1/ai/complete",
            headers=headers,
            json={"prompt": "Verify live readiness"},
        )
        assert comp.status_code == 200
        assert comp.json()["data"]["is_mock"] is True


@pytest.mark.anyio
async def test_ai_disabled_provider_fails_honestly():
    app = create_app(Settings(ai_provider="disabled", master_api_key="a" * 32))
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac,
    ):
        headers = {"X-API-Key": "a" * 32}
        prov = await ac.get("/v1/ai/providers", headers=headers)
        assert prov.status_code == 200
        assert prov.json()["data"]["active_provider"] == "disabled"
        assert prov.json()["data"]["live_configured"] is False

        comp = await ac.post(
            "/v1/ai/complete",
            headers=headers,
            json={"prompt": "Should fail honestly"},
        )
        assert comp.status_code == 503
        assert "not configured" in comp.json()["detail"].lower()


@pytest.mark.anyio
async def test_system_backup_status_and_uptime():
    app = create_app(Settings(master_api_key="a" * 32))
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac,
    ):
        headers = {"X-API-Key": "a" * 32}
        metrics = await ac.get("/v1/system/metrics", headers=headers)
        assert metrics.status_code == 200
        mdata = metrics.json()["data"]
        assert mdata["uptime_seconds"] >= 0
        assert mdata["ai_configured"] is False
        assert mdata["environment"] == "development"

        backup = await ac.get("/v1/system/backup/status", headers=headers)
        assert backup.status_code == 200
        bdata = backup.json()["data"]
        assert bdata["storage_mode"] == "memory"
        assert bdata["persistent"] is False
        assert bdata["export_endpoint"] == "/v1/hub/export"
        assert "json" in bdata["export_formats"]


@pytest.mark.anyio
@pytest.mark.parametrize(
    "provider,base_url,api_key,expected",
    [
        ("openai", "http://127.0.0.1:11434", None, False),
        ("ollama", "   ", "sk-test-only-key", False),
        ("ollama", "http://127.0.0.1:11434", None, True),
        ("openai", "", "sk-test-only-key", True),
    ],
)
async def test_ai_configured_matches_provider_credentials(
    provider, base_url, api_key, expected
):
    app = create_app(
        Settings(
            ai_provider=provider,
            ai_base_url=base_url,
            ai_api_key=api_key,
            master_api_key="a" * 32,
        )
    )
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac,
    ):
        headers = {"X-API-Key": "a" * 32}
        metrics = await ac.get("/v1/system/metrics", headers=headers)
        providers = await ac.get("/v1/ai/providers", headers=headers)
        assert metrics.status_code == 200
        assert providers.status_code == 200
        assert metrics.json()["data"]["ai_configured"] is expected
        assert providers.json()["data"]["live_configured"] is expected


@pytest.mark.anyio
async def test_negative_content_length_rejected():
    app = create_app(Settings(master_api_key="a" * 32))
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac,
    ):
        res = await ac.post(
            "/v1/auth/refresh",
            headers={"Content-Type": "application/json", "Content-Length": "-10"},
            content=b"{}",
        )
        assert res.status_code == 400
        assert "content-length" in res.json()["detail"].lower()
