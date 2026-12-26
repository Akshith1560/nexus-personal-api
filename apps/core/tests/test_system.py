import hmac
import secrets

from fastapi.testclient import TestClient

from nexus_core.main import Settings, create_app


def test_backup():
    key = secrets.token_urlsafe(40)
    h = {"X-API-Key": key}
    with TestClient(create_app(Settings(master_api_key=key, backup_secret=key))) as c:
        result = c.post("/v1/system/backup", headers=h)
        assert (
            result.headers["X-Backup-Signature"]
            == "sha256=" + hmac.digest(key.encode(), result.content, "sha256").hex()
        )
        assert key not in result.text
        assert "api_keys" not in result.json()["data"]["tables"]


def test_audit(api):
    c, h = api
    assert c.post(
        "/v1/ai/complete", headers=h, json={"prompt": "confidential prompt"}
    ).is_success
    for path in ("metrics", "audit-logs"):
        url = "/v1/system/" + path
        assert c.get(url).status_code == 401
        result = c.get(url, headers=h)
        assert result.json()["data"]
        assert "confidential prompt" not in result.text
