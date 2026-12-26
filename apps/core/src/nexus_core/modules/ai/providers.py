"""Provider calls are opt-in. Stream events are normalized before forwarding."""

import asyncio
import json
import re
from collections.abc import AsyncIterator
from typing import Any

import httpx
from fastapi import HTTPException

from ...config import Settings

type Data = dict[str, Any]


def example(schema: Data, prompt: str, depth: int = 0) -> Any:
    """Bounded JSON Schema vocabulary with no remote references or expressions."""
    if depth > 5 or set(schema) - {
        "type",
        "properties",
        "required",
        "additionalProperties",
        "items",
        "description",
    }:
        raise ValueError("Unsupported schema")
    kind = schema["type"]
    if kind == "object":
        props = schema.get("properties", {})
        required = schema.get("required", [])
        if (
            not isinstance(props, dict)
            or not isinstance(required, list)
            or not set(required) <= props.keys()
        ):
            raise ValueError("Invalid properties")
        return {
            key: example(sub, "mock:" + key, depth + 1) for key, sub in props.items()
        }
    if kind == "array":
        return [example(schema["items"], prompt, depth + 1)]
    return {
        "string": prompt[:120],
        "integer": 1,
        "number": 1.0,
        "boolean": True,
        "null": None,
    }[kind]


def matches(value: Any, schema: Data) -> bool:
    kind = schema["type"]
    if kind == "object":
        if (
            not isinstance(value, dict)
            or not set(schema.get("required", [])) <= value.keys()
        ):
            return False
        props = schema.get("properties", {})
        if (
            schema.get("additionalProperties") is False
            and not value.keys() <= props.keys()
        ):
            return False
        return all(matches(v, props[k]) for k, v in value.items() if k in props)
    if kind == "array":
        return isinstance(value, list) and all(
            matches(v, schema["items"]) for v in value
        )
    return (
        type(value)
        in {
            "number": (float, int),
            "integer": (int,),
            "boolean": (bool,),
            "string": (str,),
            "null": (type(None),),
        }[kind]
    )


async def tokens(
    settings: Settings, system: str, prompt: str, temp: float, schema: Data | None
) -> AsyncIterator[str]:
    provider = settings.ai_provider
    if provider == "mock":
        text = (
            json.dumps(example(schema, prompt))
            if schema
            else "Mock response · " + prompt
        )
        for match in re.finditer(r".{1,32}", text, re.DOTALL):
            await asyncio.sleep(0)
            yield match.group()
        return
    if not settings.ai_api_key:
        raise HTTPException(503, "Missing provider key")
    secret = settings.ai_api_key.get_secret_value()
    if schema:
        system += "\nReturn only JSON matching " + json.dumps(schema)
    payload: Data = {
        "model": settings.ai_model,
        "temperature": temp,
        "max_tokens": 1024,
        "stream": True,
        "messages": [{"role": "user", "content": prompt}],
    }
    if provider == "anthropic":
        url = "https://api.anthropic.com/v1/messages"
        headers = {"x-api-key": secret, "anthropic-version": "2023-06-01"}
        if system:
            payload["system"] = system
    else:
        base = {
            "openai": "https://api.openai.com/v1",
            "gemini": "https://generativelanguage.googleapis.com/v1beta/openai",
        }.get(provider, settings.ai_base_url)
        url = base.rstrip("/") + "/chat/completions"
        headers = {"Authorization": "Bearer " + secret}
        if system:
            payload["messages"].insert(0, {"role": "system", "content": system})
    async with (
        asyncio.timeout(60),
        httpx.AsyncClient(timeout=25, trust_env=False) as client,
        client.stream("POST", url, headers=headers, json=payload) as res,
    ):
        res.raise_for_status()
        async for line in res.aiter_lines():
            if not line.startswith("data:"):
                continue
            raw = line[5:].strip()
            if raw == "[DONE]":
                return
            data = json.loads(raw)
            if "error" in data:
                raise ValueError("Provider failure")
            if provider == "anthropic":
                if data["type"] == "message_stop":
                    return
                chunk = data.get("delta", {}).get("text")
            else:
                chunk = (data.get("choices") or [{}])[0].get("delta", {}).get("content")
            if chunk:
                yield str(chunk)
    raise ValueError("Incomplete provider stream")
