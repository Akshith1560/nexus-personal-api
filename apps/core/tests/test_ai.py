from fastapi.testclient import TestClient

from nexus_core.config import Settings
from nexus_core.main import create_app


def _make_client() -> tuple[TestClient, str]:
    master = "m" * 40
    app = create_app(
        Settings(
            storage_mode="memory",
            cache_mode="memory",
            ai_provider="mock",
            master_api_key=master,
            rate_limit_rpm=120,
        )
    )
    return TestClient(app), master


def _scoped_key(client: TestClient, master: str, scopes: list[str]) -> str:
    res = client.post(
        "/v1/auth/keys",
        headers={"X-API-Key": master},
        json={"name": f"key-{'-'.join(scopes)}", "scopes": scopes},
    )
    assert res.status_code == 201
    return str(res.json()["data"]["key"])


def test_ai_auth_scopes_and_prompt_vault() -> None:
    client, master = _make_client()
    with client:
        # Unauthenticated requests fail closed.
        assert (
            client.post("/v1/ai/complete", json={"prompt": "Hello"}).status_code == 401
        )
        assert client.get("/v1/ai/prompts").status_code == 401
        assert client.get("/v1/system/metrics").status_code == 401

        exec_key = _scoped_key(client, master, ["ai:exec"])
        admin_key = _scoped_key(client, master, ["ai:admin", "ai:exec"])
        sys_key = _scoped_key(client, master, ["system:read"])

        # ai:exec cannot administer prompts or read system metrics.
        assert (
            client.post(
                "/v1/ai/prompts",
                headers={"X-API-Key": exec_key},
                json={
                    "slug": "study-tip",
                    "name": "Study Tip",
                    "user_template": "Explain {{topic}} briefly.",
                },
            ).status_code
            == 403
        )
        assert (
            client.get(
                "/v1/system/metrics", headers={"X-API-Key": exec_key}
            ).status_code
            == 403
        )

        # Create versioned prompt with ai:admin + idempotency.
        create = client.post(
            "/v1/ai/prompts",
            headers={"X-API-Key": admin_key, "Idempotency-Key": "prompt-create-1"},
            json={
                "slug": "study-tip",
                "name": "Study Tip",
                "description": "Concise study explainer",
                "system_prompt": "Be concise.",
                "user_template": "Explain {{topic}} for {{exam}}.",
            },
        )
        assert create.status_code == 201
        tpl = create.json()["data"]
        assert tpl["version"] == 1
        assert tpl["variables"] == ["topic", "exam"]

        # Duplicate slug returns 409 without idempotency key.
        dup = client.post(
            "/v1/ai/prompts",
            headers={"X-API-Key": admin_key},
            json={
                "slug": "study-tip",
                "name": "Duplicate",
                "user_template": "Hi {{x}}",
            },
        )
        assert dup.status_code == 409

        # Patch increments version and re-extracts variables.
        patch = client.patch(
            "/v1/ai/prompts/study-tip",
            headers={"X-API-Key": admin_key},
            json={"user_template": "Summarize {{topic}} in 3 points."},
        )
        assert patch.status_code == 200
        assert patch.json()["data"]["version"] == 2
        assert patch.json()["data"]["variables"] == ["topic"]

        # Missing or extra variables fail validation.
        assert (
            client.post(
                "/v1/ai/complete",
                headers={"X-API-Key": exec_key},
                json={"template_slug": "study-tip", "variables": {}},
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/v1/ai/complete",
                headers={"X-API-Key": exec_key},
                json={
                    "template_slug": "study-tip",
                    "variables": {"topic": "FSRS", "extra": "nope"},
                },
            ).status_code
            == 422
        )

        # Mutual exclusion of prompt vs template_slug.
        assert (
            client.post(
                "/v1/ai/complete",
                headers={"X-API-Key": exec_key},
                json={"prompt": "hi", "template_slug": "study-tip"},
            ).status_code
            == 422
        )

        # Complete using prompt template and verify redacted usage accounting.
        secret_phrase = "SENSITIVE_PHRASE_998877"
        comp = client.post(
            "/v1/ai/complete",
            headers={"X-API-Key": exec_key, "Idempotency-Key": "ai-run-1"},
            json={
                "template_slug": "study-tip",
                "variables": {"topic": secret_phrase},
            },
        )
        assert comp.status_code == 200
        data = comp.json()["data"]
        assert data["provider"] == "mock"
        assert data["template_slug"] == "study-tip"
        assert data["usage"]["input_tokens"] > 0
        assert data["usage"]["output_tokens"] > 0

        # Structured JSON schema completion.
        structured = client.post(
            "/v1/ai/complete",
            headers={"X-API-Key": exec_key},
            json={
                "prompt": "Generate summary",
                "json_schema": {
                    "type": "object",
                    "properties": {
                        "title": {"type": "string"},
                        "score": {"type": "integer"},
                        "ok": {"type": "boolean"},
                    },
                },
            },
        )
        assert structured.status_code == 200
        assert structured.json()["data"]["output"] == {
            "title": "mock:title",
            "score": 1,
            "ok": True,
        }

        # SSE streaming emits token + done frames.
        with client.stream(
            "POST",
            "/v1/ai/stream",
            headers={"X-API-Key": exec_key},
            json={"prompt": "Stream this educational answer"},
        ) as resp:
            assert resp.status_code == 200
            assert "text/event-stream" in resp.headers["content-type"]
            body = "".join(resp.iter_text())
        assert "event: token\n" in body
        assert "event: done\n" in body

        # Usage runs and audit logs never leak the raw prompt text.
        runs = client.get("/v1/ai/runs", headers={"X-API-Key": exec_key})
        assert runs.status_code == 200
        assert runs.json()["data"]["summary"]["count"] == 3
        assert secret_phrase not in runs.text

        audit = client.get(
            "/v1/system/audit?action=ai.run", headers={"X-API-Key": sys_key}
        )
        assert audit.status_code == 200
        assert len(audit.json()["data"]["items"]) == 3
        assert secret_phrase not in audit.text

        metrics = client.get("/v1/system/metrics", headers={"X-API-Key": sys_key})
        assert metrics.status_code == 200
        assert metrics.json()["data"]["ai_provider"] == "mock"
        assert metrics.json()["data"]["counts"]["ai_runs"] == 3
        assert metrics.json()["data"]["counts"]["prompt_templates"] == 1

        # Soft-delete prompt hides it from subsequent reads.
        assert (
            client.delete(
                "/v1/ai/prompts/study-tip", headers={"X-API-Key": admin_key}
            ).status_code
            == 204
        )
        assert (
            client.get(
                "/v1/ai/prompts/study-tip", headers={"X-API-Key": exec_key}
            ).status_code
            == 404
        )


def test_mock_responses_carry_is_mock() -> None:
    client, master = _make_client()
    with client:
        exec_key = _scoped_key(client, master, ["ai:exec"])
        # Complete response carries is_mock: true for the mock provider.
        comp = client.post(
            "/v1/ai/complete",
            headers={"X-API-Key": exec_key},
            json={"prompt": "Hello"},
        )
        assert comp.status_code == 200
        assert comp.json()["data"]["is_mock"] is True
        assert comp.json()["data"]["provider"] == "mock"

        # Stream done frame carries is_mock: true for the mock provider.
        with client.stream(
            "POST",
            "/v1/ai/stream",
            headers={"X-API-Key": exec_key},
            json={"prompt": "Stream"},
        ) as resp:
            assert resp.status_code == 200
            body = "".join(resp.iter_text())
        assert '"is_mock": true' in body or '"is_mock":true' in body
