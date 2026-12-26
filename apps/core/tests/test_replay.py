from datetime import UTC, datetime, timedelta

import pytest


@pytest.mark.parametrize(
    ("method", "path", "scope", "body", "changed"),
    [
        (
            "POST",
            "/v1/catalog",
            "catalog:write",
            {"title": "Example", "domain": "books"},
            {"title": "Changed", "domain": "books"},
        ),
        (
            "PUT",
            "/v1/profile/status",
            "profile:write",
            {"state": "coding"},
            {"state": "away"},
        ),
    ],
)
@pytest.mark.parametrize(
    ("change", "expected"), [("expiry", 401), ("scope", 403), ("revoke", 401)]
)
def test_access_checked_before_replay_or_conflict(
    api, method, path, scope, body, changed, change, expected
):
    client, root = api
    key = client.post(
        "/v1/auth/keys", headers=root, json={"name": "writer", "scopes": [scope]}
    ).json()["data"]
    headers = {"X-API-Key": key["key"], "Idempotency-Key": "retry"}

    def write(payload):
        return client.request(method, path, headers=headers, json=payload)

    original = write(body)
    assert original.is_success
    replay = write(body)
    assert replay.content == original.content
    assert replay.headers["x-idempotent-replay"] == "true"
    assert write(changed).status_code == 409
    if change == "revoke":
        assert client.delete("/v1/auth/keys/" + key["id"], headers=root).is_success
    else:
        values = (
            {"expires_at": datetime.now(UTC) - timedelta(seconds=5)}
            if change == "expiry"
            else {"scopes": ["hub:read"]}
        )
        client.portal.call(client.app.state.store.update, "api_keys", key["id"], values)
    for payload in [changed, body]:
        rejected = write(payload)
        assert rejected.status_code == expected
        assert "x-idempotent-replay" not in rejected.headers


def test_session_rotation(api):
    client, root = api
    pair = client.post("/v1/auth/token", headers=root).json()["data"]

    def write(token):
        return client.post(
            "/v1/catalog",
            headers={"Authorization": "Bearer " + token, "Idempotency-Key": "jwt"},
            json={"domain": "custom", "title": "A"},
        )

    original = write(pair["access_token"])
    assert original.status_code == 201
    updated = client.post(
        "/v1/auth/refresh", json={"refresh_token": pair["refresh_token"]}
    ).json()["data"]
    assert write(pair["access_token"]).status_code == 401
    replay = write(updated["access_token"])
    assert replay.headers["x-idempotent-replay"] == "true"
    assert replay.content == original.content


def test_separate_actors_and_request_headers(api):
    client, root = api

    def write(actor, request_id):
        return client.post(
            "/v1/catalog",
            headers={**actor, "Idempotency-Key": "same", "X-Request-ID": request_id},
            json={"title": "Entry", "domain": "books"},
        )

    key = client.post(
        "/v1/auth/keys",
        headers=root,
        json={"name": "writer", "scopes": ["catalog:write"]},
    ).json()["data"]
    first = write(root, "first")
    other = write({"X-API-Key": key["key"]}, "other")
    assert first.json()["data"]["id"] != other.json()["data"]["id"]
    replay = write(root, "retry")
    assert replay.content == first.content
    assert replay.headers["x-request-id"] == "retry"
    assert replay.status_code == 201


def test_mutations_require_explicit_replay_policy(api):
    client, _ = api
    for path, operations in client.app.openapi()["paths"].items():
        for method in {"post", "put"} & operations.keys():
            operation = operations[method]
            if path in {"/v1/ai/stream", "/v1/system/backup", "/v1/ai/webhooks"}:
                assert operation.get("x-idempotent") is False and operation.get(
                    "security"
                )
                continue
            if path.startswith("/v1/auth/"):
                assert "x-idempotent" not in operation
            else:
                assert operation.get("x-idempotent") is True, path
                assert operation.get("security"), path


def test_key_constraints(api):
    client, root = api
    for value in ["", "a" * 256]:
        result = client.put(
            "/v1/profile/status",
            headers={**root, "Idempotency-Key": value},
            json={"state": "away"},
        )
        assert result.status_code == 422
        assert result.headers["content-type"] == "application/problem+json"


@pytest.mark.asyncio
async def test_busy_slot_released_on_failure():
    import asyncio

    from fastapi import HTTPException, Request

    from nexus_core.middleware.idempotency import Replay

    async def receive():
        return {"type": "http.request", "body": b"{}"}

    req = Request(
        {
            "type": "http",
            "method": "POST",
            "path": "/write",
            "query_string": b"",
            "headers": [(b"idempotency-key", b"retry")],
        },
        receive,
    )
    replay = Replay()
    started = asyncio.Event()
    release = asyncio.Event()

    async def failing():
        started.set()
        await release.wait()
        raise RuntimeError("failed")

    async def success():
        return {"done": True}

    task = asyncio.create_task(replay.run(req, "actor", failing))
    await asyncio.wait_for(started.wait(), timeout=2)
    try:
        with pytest.raises(HTTPException) as exc:
            await replay.run(req, "actor", success)
        assert exc.value.status_code == 409
    finally:
        release.set()
        with pytest.raises(RuntimeError):
            await task
    assert await replay.run(req, "actor", success) == {"done": True}
