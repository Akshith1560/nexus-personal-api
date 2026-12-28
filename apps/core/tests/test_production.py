import json
import logging
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from jsonschema import validate
from pydantic import SecretStr, ValidationError

from nexus_core.config import Settings
from nexus_core.main import create_app

schemas = Path("../../packages/contracts/schemas")


def test_production_settings_fail_fast():
    with pytest.raises(ValidationError, match="STORAGE_MODE"):
        Settings(
            environment="production",
            storage_mode="memory",
            jwt_secret=SecretStr("x" * 40),
            cors_origins=["https://console.example.com"],
        )

    with pytest.raises(ValidationError, match="JWT_SECRET"):
        Settings(
            environment="production",
            storage_mode="postgres",
            database_url="postgresql+asyncpg://user:pass@host/db",
            cors_origins=["https://console.example.com"],
        )

    with pytest.raises(ValidationError, match="CORS_ORIGINS"):
        Settings(
            environment="production",
            storage_mode="postgres",
            database_url="postgresql+asyncpg://user:pass@host/db",
            jwt_secret=SecretStr("x" * 40),
            cors_origins=["*"],
        )

    valid = Settings(
        environment="production",
        storage_mode="postgres",
        database_url="postgresql+asyncpg://user:pass@host/db",
        jwt_secret=SecretStr("x" * 40),
        cors_origins=["https://console.example.com"],
        trusted_proxy_hops=1,
    )
    assert valid.environment == "production"
    assert valid.trusted_proxy_hops == 1


def test_production_settings_from_env(monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("STORAGE_MODE", "postgres")
    monkeypatch.setenv("DATABASE_URL", "postgresql+asyncpg://user:pass@host/db")
    monkeypatch.setenv("JWT_SECRET", "s" * 48)
    monkeypatch.setenv("CORS_ORIGINS", '["https://console.example.com"]')
    cfg = Settings()
    assert cfg.environment == "production"
    assert cfg.cors_origins == ["https://console.example.com"]


def test_proxy_aware_rate_limiting():
    # With trusted_proxy_hops=0, X-Forwarded-For is ignored (prevents spoofing).
    direct = TestClient(create_app(Settings(rate_limit_rpm=1, trusted_proxy_hops=0)))
    assert (
        direct.get("/health", headers={"X-Forwarded-For": "1.1.1.1"}).status_code == 200
    )
    assert (
        direct.get("/health", headers={"X-Forwarded-For": "2.2.2.2"}).status_code == 429
    )

    # With trusted_proxy_hops=1, distinct clients get separate buckets,
    # while left-side spoofing is ignored.
    proxied = TestClient(create_app(Settings(rate_limit_rpm=1, trusted_proxy_hops=1)))
    assert (
        proxied.get("/health", headers={"X-Forwarded-For": "203.0.113.10"}).status_code
        == 200
    )
    assert (
        proxied.get(
            "/health", headers={"X-Forwarded-For": "9.9.9.9, 203.0.113.10"}
        ).status_code
        == 429
    )
    assert (
        proxied.get("/health", headers={"X-Forwarded-For": "203.0.113.11"}).status_code
        == 200
    )


def test_payload_size_limit_and_invalid_content_length():
    client = TestClient(create_app(Settings(max_request_bytes=64)))
    oversized = client.post(
        "/v1/auth/refresh",
        content=b'{"refresh_token":"' + b"a" * 100 + b'"}',
        headers={"Content-Type": "application/json"},
    )
    assert oversized.status_code == 413
    assert oversized.headers["content-type"] == "application/problem+json"
    validate(
        oversized.json(),
        json.loads((schemas / "problem-details.schema.json").read_text()),
    )

    bad_len = client.get("/health", headers={"Content-Length": "not-a-number"})
    assert bad_len.status_code == 400

    neg_len = client.get("/health", headers={"Content-Length": "-1"})
    assert neg_len.status_code == 400


def test_security_headers_and_duration_log():
    records: list[str] = []

    class Capture(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            records.append(record.getMessage())

    logger = logging.getLogger("uvicorn.error")
    handler = Capture()
    prev_level = logger.level
    prev_disabled = logger.disabled
    logger.disabled = False
    logger.setLevel(logging.INFO)
    logger.addHandler(handler)
    try:
        with TestClient(create_app(Settings())) as client:
            res = client.get("/health")
    finally:
        logger.removeHandler(handler)
        logger.setLevel(prev_level)
        logger.disabled = prev_disabled
    assert res.status_code == 200
    assert (
        res.headers["permissions-policy"] == "camera=(), microphone=(), geolocation=()"
    )
    payloads = [json.loads(msg) for msg in records]
    assert any(
        isinstance(entry.get("duration_ms"), (int, float))
        and entry.get("status") == 200
        for entry in payloads
    )
