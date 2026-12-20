from secrets import token_urlsafe

import pytest
from fastapi.testclient import TestClient

from nexus_core.main import Settings, create_app


@pytest.fixture
def api():
    key = token_urlsafe(40)
    with TestClient(create_app(Settings(master_api_key=key))) as client:
        yield client, {"X-API-Key": key}
