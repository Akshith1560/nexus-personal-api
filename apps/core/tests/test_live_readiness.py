import pytest
from httpx import ASGITransport, AsyncClient

from nexus_core.config import Settings
from nexus_core.main import create_app


@pytest.mark.anyio
async def test_ai_providers_discovery_and_mock_labeling():
    app = create_app(Settings(ai_provider="mock", master_api_key="a" * 32))
    async with app.router.lifespan_context(app):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as ac:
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
    async with app.router.lifespan_context(app):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as ac:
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
    async with app.router.lifespan_context(app):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as ac:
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
