import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from jsonschema import validate

from nexus_core.main import Settings, create_app

schemas = Path("../../packages/contracts/schemas")


@pytest.mark.parametrize(
    "path", ["/", "/health", "/ready", "/docs", "/scalar", "/openapi.json", "/redoc"]
)
def test_routes(path):
    with TestClient(create_app(Settings())) as client:
        response = client.get(path)
    assert response.status_code == 200
    assert response.headers["x-frame-options"] == "DENY"
    if path in ("/", "/health", "/ready"):
        validate(
            response.json(), json.loads((schemas / "envelope.schema.json").read_text())
        )
        assert response.json()["meta"]["request_id"] == response.headers["x-request-id"]


def test_limits():
    client = TestClient(create_app(Settings(rate_limit_rpm=1)))
    for status in [404, 429]:
        result = client.get("/missing")
        assert result.status_code == status
        validate(
            result.json(),
            json.loads((schemas / "problem-details.schema.json").read_text()),
        )


def test_replay(api):
    from fastapi import Depends, Request

    from nexus_core.auth.dependencies import require
    from nexus_core.middleware.idempotency import idempotent

    client, root = api
    writes = []

    @idempotent(client.app.router, "POST", "/write")
    async def write(
        req: Request, value: dict, writer: str = Depends(require("hub:write"))
    ):
        writes.append(value)
        return value

    client.headers.update({**root, "Idempotency-Key": "one"})
    assert client.post("/write", json={}).status_code == 200
    assert client.post("/write", json={}).headers["x-idempotent-replay"] == "true"
    assert client.post("/write", json={"new": True}).status_code == 409
    assert writes == [{}]
    assert (
        client.post("/write", json=1, headers={"Idempotency-Key": "two"}).status_code
        == 422
    )


@pytest.mark.parametrize(
    ("component", "method"), [("store", "check"), ("cache", "get")]
)
def test_ready_dependency_failure(api, monkeypatch, caplog, component, method):
    client, _ = api

    async def unavailable(*args):
        raise RuntimeError("private-detail")

    with monkeypatch.context() as patch:
        patch.setattr(getattr(client.app.state, component), method, unavailable)
        result = client.get("/ready")
        assert result.status_code == 503
        assert result.headers["cache-control"] == "no-store"
        assert result.headers["content-type"] == "application/problem+json"
        assert "private-detail" not in result.text + caplog.text
        assert client.get("/health").status_code == 200
    assert client.get("/ready").status_code == 200


def test_exception_redaction(api, caplog):
    client, _ = api

    @client.app.get("/failure")
    async def fail():
        raise RuntimeError("sensitive-detail")

    result = client.get("/failure")
    assert result.status_code == 500
    assert "sensitive-detail" not in result.text + caplog.text
