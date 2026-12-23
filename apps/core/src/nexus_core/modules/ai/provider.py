import asyncio
import json
import time
from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True, slots=True)
class CompletionResult:
    provider: str
    model: str
    output: str | dict[str, Any]
    input_tokens: int
    output_tokens: int
    latency_ms: int


def estimate_tokens(text: str) -> int:
    words = text.split()
    return max(1, int(len(words) * 1.3)) if words else 1


def _build_mock_json(schema: dict[str, Any], prompt: str) -> dict[str, Any]:
    props = schema.get("properties")
    if not isinstance(props, dict) or not props:
        return {"summary": f"Mock structured output ({estimate_tokens(prompt)} tokens)"}
    result: dict[str, Any] = {}
    for key, spec in props.items():
        kind = spec.get("type") if isinstance(spec, dict) else "string"
        if kind == "integer":
            result[key] = 1
        elif kind == "number":
            result[key] = 1.0
        elif kind == "boolean":
            result[key] = True
        elif kind == "array":
            result[key] = []
        elif kind == "object":
            result[key] = {}
        else:
            result[key] = f"mock:{key}"
    return result


def mock_complete(
    prompt: str,
    *,
    system_prompt: str = "",
    model: str = "nexus-mock-1",
    json_schema: dict[str, Any] | None = None,
) -> CompletionResult:
    started = time.perf_counter()
    combined = f"{system_prompt}\n{prompt}".strip()
    input_tokens = estimate_tokens(combined)
    if json_schema is not None:
        payload: str | dict[str, Any] = _build_mock_json(json_schema, prompt)
        output_text = json.dumps(payload, sort_keys=True)
    else:
        preview = " ".join(prompt.split()[:12])
        payload = f"[mock:{model}] Completed request: {preview}"
        output_text = payload
    output_tokens = estimate_tokens(output_text)
    latency_ms = max(1, int((time.perf_counter() - started) * 1000))
    return CompletionResult(
        provider="mock",
        model=model,
        output=payload,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        latency_ms=latency_ms,
    )


async def mock_stream_tokens(
    prompt: str,
    *,
    model: str = "nexus-mock-1",
    chunk_delay_sec: float = 0.0,
) -> AsyncIterator[str]:
    preview = " ".join(prompt.split()[:12])
    text = f"[mock:{model}] Completed request: {preview}"
    for word in text.split():
        if chunk_delay_sec > 0:
            await asyncio.sleep(chunk_delay_sec)
        yield word + " "
