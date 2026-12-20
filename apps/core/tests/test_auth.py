import secrets

import pytest
from fastapi.testclient import TestClient

from nexus_core.main import Settings, create_app


@pytest.fixture
def client():
    key = secrets.token_urlsafe(48)
    with TestClient(
        create_app(Settings(master_api_key=key)),
        base_url="http://testserver/v1/auth/",
        headers={"X-API-Key": key},
    ) as c:
        yield c


def create(client, scope="admin:*", **opts):
    res = client.post("keys", json={"name": "test", "scopes": [scope], **opts})
    assert res.status_code == 201, res.text
    assert res.headers["cache-control"] == "no-store"
    return res.json()["data"]


def test_missing(client):
    client.headers.clear()
    assert client.get("keys").status_code == 401


def test_scope(client):
    key = create(client, "hub:read")
    assert key["key"] not in client.get("keys").text
    assert "key_hash" not in client.get("keys").text
    assert client.get("keys", headers={"X-API-Key": key["key"]}).status_code == 403


def test_expired(client):
    key = create(client, expires_at="2020-01-01T00:00:00Z")
    assert client.post("token", headers={"X-API-Key": key["key"]}).status_code == 401


def test_revoked(client):
    key = create(client)
    headers = {"X-API-Key": key["key"]}
    session = client.post("token", headers=headers).json()["data"]
    assert client.delete("keys/" + key["id"]).status_code == 200
    assert client.get("keys", headers=headers).status_code == 401
    client.headers.clear()
    assert (
        client.get(
            "keys", headers={"Authorization": "Bearer " + session["access_token"]}
        ).status_code
        == 401
    )
    assert (
        client.post(
            "refresh", json={"refresh_token": session["refresh_token"]}
        ).status_code
        == 401
    )


def test_rotate(client):
    session = client.post("token").json()["data"]
    client.headers.clear()
    old = {"refresh_token": session["refresh_token"]}
    replacement = client.post("refresh", json=old).json()["data"]
    headers = {"Authorization": "Bearer " + replacement["access_token"]}
    assert client.get("keys", headers=headers).status_code == 200
    assert client.post("refresh", json=old).status_code == 401
    assert client.get("keys", headers=headers).status_code == 401
    assert (
        client.post(
            "refresh", json={"refresh_token": replacement["refresh_token"]}
        ).status_code
        == 401
    )


def test_logout(client):
    session = client.post("token").json()["data"]
    body = {"refresh_token": session["refresh_token"]}
    assert client.post("revoke", json=body).status_code == 200
    assert client.post("refresh", json=body).status_code == 401


def test_limit(client):
    key = create(client, rate_limit_rpm=1)
    headers = {"X-API-Key": key["key"]}
    assert client.get("keys", headers=headers).status_code == 200
    res = client.get("keys", headers=headers)
    assert res.status_code == 429
    assert int(res.headers["retry-after"]) > 0


def test_pages(client):
    first = create(client)
    second = create(client)
    page = client.get("keys?limit=1").json()
    assert page["data"][0]["id"] == second["id"]
    cursor = page["meta"]["pagination"]["next_cursor"]
    assert (
        client.get("keys", params={"cursor": cursor}).json()["data"][0]["id"]
        == first["id"]
    )
    assert client.get("keys?cursor=bad").status_code == 422


def test_credentials_never_replayed(client):
    headers = {"Idempotency-Key": "test"}
    one = client.post("token", headers=headers).json()["data"]
    two = client.post("token", headers=headers).json()["data"]
    assert one["refresh_token"] != two["refresh_token"]
