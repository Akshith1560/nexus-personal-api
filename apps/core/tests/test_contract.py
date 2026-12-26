import json
from pathlib import Path

from openapi_spec_validator import validate

from nexus_core.main import app

contracts = Path(__file__).resolve().parents[3] / "packages" / "contracts"


def test_openapi():
    doc = app.openapi()
    validate(doc)
    assert doc["openapi"].startswith("3.1.")
    assert doc == json.loads((contracts / "openapi.json").read_text())
    for name, file in [("Envelope", "envelope"), ("ProblemDetails", "problem-details")]:
        expected = json.loads(
            (contracts / "schemas" / f"{file}.schema.json").read_text()
        )
        assert doc["components"]["schemas"][name] == expected


def test_response_types():
    paths = app.openapi()["paths"]
    for path, methods in paths.items():
        for op in methods.values():
            for code, details in op["responses"].items():
                if code == "default" or code.startswith(("4", "5")):
                    assert "application/problem+json" in details["content"]
                if code in {"200", "201"} and path not in {
                    "/v1/profile/resume",
                    "/v1/profile/badge.svg",
                    "/v1/ai/stream",
                }:
                    assert (
                        details["content"]["application/json"]["schema"]["$ref"]
                        == "#/components/schemas/Envelope"
                    ), path
    assert (
        "image/svg+xml"
        in paths["/v1/profile/badge.svg"]["get"]["responses"]["200"]["content"]
    )
    assert "304" in paths["/v1/profile"]["get"]["responses"]
    assert (
        "text/event-stream"
        in paths["/v1/ai/stream"]["post"]["responses"]["200"]["content"]
    )
