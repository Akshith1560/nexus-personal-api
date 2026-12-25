from secrets import token_urlsafe
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from nexus_core.main import Settings, create_app


@pytest.fixture(autouse=True)
def isolated_cache_namespace(monkeypatch: pytest.MonkeyPatch) -> str:
    """Give every test function its own Redis/cache namespace to prevent cross-test 429 bleed."""
    namespace = f"nexus-test-{uuid4().hex[:12]}"
    monkeypatch.setenv("CACHE_NAMESPACE", namespace)
    return namespace


@pytest.fixture
def api():
    key = token_urlsafe(40)
    with TestClient(create_app(Settings(master_api_key=key))) as client:
        yield client, {"X-API-Key": key}
