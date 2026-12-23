"""Document the response envelopes applied by shared request handlers."""

from typing import Any

from fastapi import FastAPI


def fields(**properties: Any) -> dict[str, Any]:
    return {"type": "object", "required": list(properties), "properties": properties}


def content(media: str, schema: dict[str, Any]) -> dict[str, Any]:
    return {media: {"schema": schema}}


class NexusAPI(FastAPI):
    def openapi(self) -> dict[str, Any]:
        if self.openapi_schema is not None:
            return self.openapi_schema
        spec = super().openapi()
        schemas = spec["components"]["schemas"]
        string = {"type": "string"}
        schemas["ProblemDetails"] = fields(
            type=string,
            title=string,
            status={"type": "integer"},
            detail=string,
            instance=string,
            request_id=string,
        )
        schemas["Envelope"] = fields(
            data={}, meta=fields(request_id=string, timestamp=string, version=string)
        )
        problem = content(
            "application/problem+json", {"$ref": "#/components/schemas/ProblemDetails"}
        )
        envelope = content(
            "application/json", {"$ref": "#/components/schemas/Envelope"}
        )
        for path, operations in spec["paths"].items():
            for method, operation in operations.items():
                if method not in {"get", "post", "put", "patch", "delete"}:
                    continue
                responses = operation["responses"]
                responses.setdefault("default", {"description": "Request failed"})
                responses.setdefault("429", {"description": "Rate limit reached"})
                if operation.get("security"):
                    responses.setdefault("401", {"description": "Invalid credentials"})
                    responses.setdefault("403", {"description": "Insufficient scope"})
                if path == "/v1/auth/token":
                    operation["security"] = [{"APIKeyHeader": []}]
                if path == "/v1/profile" and method == "get":
                    responses["304"] = {"description": "Profile unchanged"}
                    operation.setdefault("parameters", []).append(
                        {"in": "header", "name": "If-None-Match", "schema": string}
                    )
                for code, details in responses.items():
                    if code == "default" or code.startswith(("4", "5")):
                        details["content"] = problem
                    elif code in {"200", "201"}:
                        if path == "/v1/profile/badge.svg":
                            details["content"] = content("image/svg+xml", string)
                        elif path == "/v1/profile/resume":
                            details["content"] = content(
                                "application/json", {"type": "object"}
                            )
                        elif path == "/v1/ai/stream":
                            details["content"] = content("text/event-stream", string)
                        else:
                            original = (
                                details.get("content", {})
                                .get("application/json", {})
                                .get("schema", {})
                            )
                            if (
                                not original
                                or original.get("$ref") == "#/components/schemas/Result"
                                or original.get("additionalProperties") is True
                            ):
                                details["content"] = envelope
        return spec
