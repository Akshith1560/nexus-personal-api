import asyncio

import pytest
from alembic.config import Config
from fastapi.testclient import TestClient

from alembic import command
from nexus_core.cache.memory import MemoryCache
from nexus_core.main import Settings, create_app
from nexus_core.storage.factory import storage


@pytest.fixture(params=["memory", "sqlite"])
def settings(request, tmp_path, monkeypatch):
    url = f"sqlite+aiosqlite:///{tmp_path}/db.sqlite"
    if request.param == "sqlite":
        monkeypatch.setenv("DATABASE_URL", url)
        command.upgrade(Config("alembic.ini"), "head")
    return Settings(storage_mode=request.param, database_url=url)


@pytest.mark.asyncio
async def test_crud(settings):
    store = storage(settings)
    await store.start()
    try:
        row = await store.create(
            "notes",
            {
                "slug": "alpha",
                "title": "First",
                "content_md": "Hello",
                "tags": ["demo"],
                "is_pinned": False,
                "version": 1,
            },
        )
        key = row["id"]
        assert await store.get("notes", key) == row
        changed = await store.update("notes", key, {"title": "Second"})
        assert changed["title"] == "Second"
        assert await store.delete("notes", key)
        assert await store.get("notes", key) is None
        assert await store.update("notes", key, {"title": "Third"}) is None
        assert not await store.delete("notes", key)
    finally:
        await store.close()


def test_restart(settings):
    app = create_app(settings)
    with TestClient(app) as client:
        assert client.get("/ready").status_code == 200
        client.portal.call(
            app.state.store.create,
            "live_status",
            {"id": "test", "state": "offline", "message": "", "activity_meta": {}},
        )
    with TestClient(app) as client:
        row = client.portal.call(app.state.store.get, "live_status", "test")
        assert bool(row) == (settings.storage_mode == "sqlite")


@pytest.mark.asyncio
async def test_expiry():
    cache = MemoryCache()
    await cache.set("item", b"data", 1)
    assert await cache.get("item") == b"data"
    await asyncio.sleep(1.05)
    assert await cache.get("item") is None
