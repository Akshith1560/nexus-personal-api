import hmac
import secrets

import httpx
import pytest
from fastapi.testclient import TestClient

from nexus_core.main import Settings, create_app
from nexus_core.modules.ai import hooks

root = "/v1/ai"


def test_vault(api):
    c, h = api
    p = root + "/prompts"
    obj = c.post(
        p,
        headers=h,
        json={"slug": "hello", "name": "Welcome", "user_template": "Hello {{name}}"},
    ).json()["data"]
    path = p + "/" + obj["slug"]
    assert (
        c.patch(path, headers=h, json={"name": "Greeting"}).json()["data"]["version"]
        == 2
    )
    body = {"template_slug": "hello"}
    assert c.post(root + "/complete", headers=h, json=body).status_code == 422
    body["variables"] = {"name": "Ada"}
    assert (
        "Hello Ada"
        in c.post(root + "/complete", headers=h, json=body).json()["data"]["output"]
    )
    result = c.post(root + "/stream", headers=h, json=body)
    assert "event: token" in result.text and "event: done" in result.text
    assert c.delete(path, headers=h).is_success
    assert c.get(path, headers=h).status_code == 404


def test_tools(api):
    c, h = api
    p = root + "/tools"
    assert len(c.get(p, headers=h).json()["data"]) == 5
    body = {"name": "update_status", "arguments": {"state": "coding"}}
    assert c.post(p + "/invoke", headers=h, json=body).is_success
    body["arguments"] = {}
    assert c.post(p + "/invoke", headers=h, json=body).status_code == 422
    key = c.post(
        "/v1/auth/keys", headers=h, json={"name": "restricted", "scopes": ["ai:exec"]}
    ).json()["data"]["key"]
    assert (
        c.post(p + "/invoke", headers={"X-API-Key": key}, json=body).status_code == 403
    )


def test_hooks(monkeypatch):
    key = secrets.token_urlsafe(40)
    h = {"X-API-Key": key}
    sent = []

    async def fake(url, secret, body):
        sent.append(secret)
        return 503

    monkeypatch.setattr(hooks, "send", fake)
    with TestClient(
        create_app(
            Settings(
                master_api_key=key,
                webhook_secret=key,
                inbound_secret=key,
                cron_secret=key,
                allow_webhook_delivery=True,
            )
        )
    ) as c:
        p = root + "/webhooks"
        secret = c.post(
            p,
            headers=h,
            json={
                "name": "test",
                "target_url": "https://example.org/test",
                "events": ["profile.status.updated"],
            },
        ).json()["data"]["signing_secret"]
        assert secret not in c.get(p, headers=h).text
        raw = b'{"action":"status","data":{"state":"coding"}}'
        url = p + "/inbound/test"
        assert not c.post(url, content=raw).is_success
        assert c.post(
            url,
            content=raw,
            headers={
                "Content-Type": "application/json",
                "X-Hub-Signature-256": "sha256="
                + hmac.digest(key.encode(), raw, "sha256").hex(),
            },
        ).is_success
        for n in (1, 0):
            assert (
                c.post(root + "/cron/tick", headers={"X-Cron-Secret": key}).json()[
                    "data"
                ]["attempted"]
                == n
            )
        assert sent == [secret]


@pytest.mark.parametrize(
    "provider", ["openai", "openai_compatible", "gemini", "anthropic"]
)
def test_adapters(monkeypatch, provider):
    key = secrets.token_urlsafe(40)
    client = httpx.AsyncClient

    def handle(req):
        stream = 'data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n'
        if provider == "anthropic":
            stream = 'data: {"type":"content_block_delta","delta":{"text":"ok"}}\n\ndata: {"type":"message_stop"}\n\n'
        return httpx.Response(200, text=stream)

    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **kw: client(transport=httpx.MockTransport(handle), **kw),
    )
    with TestClient(
        create_app(
            Settings(
                master_api_key=key,
                ai_provider=provider,
                ai_api_key=key,
                ai_model="test",
                ai_base_url="https://example.org/v1",
                allow_external_ai=True,
            )
        )
    ) as c:
        assert (
            c.post(
                root + "/complete", headers={"X-API-Key": key}, json={"prompt": "Hi"}
            ).json()["data"]["output"]
            == "ok"
        )
