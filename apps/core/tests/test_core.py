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
    response = TestClient(create_app(Settings())).get(path)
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


def test_replay():
    app = create_app(Settings())
    writes = []

    @app.post("/write")
    async def write(value: dict):
        writes.append(value)
        return value

    client = TestClient(app, headers={"Idempotency-Key": "one"})
    assert client.post("/write", json={}).status_code == 200
    assert client.post("/write", json={}).headers["x-idempotent-replay"] == "true"
    assert client.post("/write", json={"new": True}).status_code == 409
    assert writes == [{}]
    assert (
        client.post("/write", json=1, headers={"Idempotency-Key": "two"}).status_code
        == 422
    )
