"""Exercise rotation races and recovery without persistent user data."""

import sqlite3
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from secrets import token_urlsafe
from threading import Barrier

from alembic.config import Config
from fastapi.testclient import TestClient

from alembic import command
from nexus_core.main import Settings, create_app


def race(client, root):
    def exchange():
        result = client.post("/v1/auth/token", headers=root)
        assert result.status_code == 200
        return result.json()["data"]

    session = exchange()
    independent = exchange()
    gate = Barrier(2, timeout=10)

    def rotate():
        gate.wait()
        return client.post(
            "/v1/auth/refresh", json={"refresh_token": session["refresh_token"]}
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(rotate) for _ in range(2)]
        results = [job.result(timeout=20) for job in futures]
    assert sorted(result.status_code for result in results) == [200, 401]
    replacement = next(r for r in results if r.is_success).json()["data"]

    def inspect(pair):
        return client.get(
            "/v1/auth/keys", headers={"Authorization": "Bearer " + pair["access_token"]}
        ).status_code

    assert inspect(session) == 401
    assert inspect(replacement) == 401
    assert (
        client.post(
            "/v1/auth/refresh", json={"refresh_token": replacement["refresh_token"]}
        ).status_code
        == 401
    )
    assert inspect(independent) == 200


def test_concurrent_refresh(api):
    race(*api)


def test_sqlite_online_recovery(tmp_path, monkeypatch):
    source = tmp_path / "source.sqlite"
    recovered = tmp_path / "recovered.sqlite"
    url = "sqlite+aiosqlite:///" + source.as_posix()
    monkeypatch.setenv("DATABASE_URL", url)
    command.upgrade(Config("alembic.ini"), "head")
    master = token_urlsafe(48)
    root = {"X-API-Key": master}

    def app(path):
        return create_app(
            Settings(
                storage_mode="sqlite",
                cache_mode="memory",
                database_url="sqlite+aiosqlite:///" + path.as_posix(),
                master_api_key=master,
            )
        )

    with TestClient(app(source)) as client:
        race(client, root)
        body = {"title": "Recovery fixture", "domain": "books", "is_public": False}
        created = client.post("/v1/catalog", headers=root, json=body)
        assert created.status_code == 201
        path = "/v1/catalog/" + created.json()["data"]["id"]
        with (
            closing(sqlite3.connect(source)) as live,
            closing(sqlite3.connect(recovered)) as copy,
        ):
            live.backup(copy)
            assert copy.execute("PRAGMA integrity_check").fetchone() == ("ok",)
            assert not copy.execute("PRAGMA foreign_key_check").fetchall()
        assert client.delete(path, headers=root).is_success
        assert client.get(path, headers=root).status_code == 404

    with TestClient(app(recovered)) as client:
        assert client.get("/ready").is_success
        assert client.get(path).status_code == 404
        result = client.get(path, headers=root).json()["data"]
        assert result["title"] == body["title"]
        assert result["is_public"] is False
