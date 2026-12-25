"""Replay JSON results only after FastAPI resolves the route's writer dependency."""

import hashlib
import json
from collections.abc import Awaitable, Callable
from functools import wraps
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import TypeAdapter

from ..cache.base import Cache
from ..cache.memory import MemoryCache

type Payload = dict[str, Any]

_IDEMPOTENCY_TTL_SECONDS = 86400
_INFLIGHT_LOCK_TTL_SECONDS = 30
_PAYLOAD_ADAPTER: TypeAdapter[Any] = TypeAdapter(Any)


class Replay:
    def __init__(self, backend: Cache | None = None) -> None:
        self.backend: Cache = backend or MemoryCache()

    def bind(self, backend: Cache) -> None:
        self.backend = backend

    async def run(
        self, req: Request, actor: str, execute: Callable[[], Awaitable[Payload]]
    ) -> Payload:
        key = req.headers.get("idempotency-key")
        if key is None:
            return await execute()
        if not key.strip() or len(key) > 255:
            raise HTTPException(422, "Invalid Idempotency-Key")
        identity = [actor, req.method, req.url.path, req.url.query, key]
        slot = hashlib.sha256(json.dumps(identity).encode()).hexdigest()
        digest = hashlib.sha256(await req.body()).hexdigest()
        result_key = f"idem:res:{slot}"
        lock_key = f"idem:lock:{slot}"

        cached = await self.backend.get(result_key)
        if cached is not None:
            record = json.loads(cached.decode("utf-8"))
            if record.get("digest") != digest:
                raise HTTPException(409, "Idempotency key in use or payload changed.")
            req.state.replayed = True
            return dict(record["result"])

        acquired = await self.backend.set_if_absent(
            lock_key, b"1", _INFLIGHT_LOCK_TTL_SECONDS
        )
        if not acquired:
            raise HTTPException(409, "Idempotency key in use or payload changed.")
        try:
            # Double-check after acquiring lock in case a concurrent writer just finished.
            cached = await self.backend.get(result_key)
            if cached is not None:
                record = json.loads(cached.decode("utf-8"))
                if record.get("digest") != digest:
                    raise HTTPException(
                        409, "Idempotency key in use or payload changed."
                    )
                req.state.replayed = True
                return dict(record["result"])
            result = await execute()
            encoded = _PAYLOAD_ADAPTER.dump_python(result, mode="json")
            serialized = json.dumps({"digest": digest, "result": encoded}).encode(
                "utf-8"
            )
            await self.backend.set(result_key, serialized, _IDEMPOTENCY_TTL_SECONDS)
            return result
        finally:
            await self.backend.delete(lock_key)


def _wrap[**P](
    endpoint: Callable[P, Awaitable[Payload]],
) -> Callable[P, Awaitable[Payload]]:
    """Apply below the route decorator on JSON writes with req and writer parameters."""

    @wraps(endpoint)
    async def wrapped(*args: P.args, **kwargs: P.kwargs) -> Payload:
        req = kwargs.get("req")
        writer = kwargs.get("writer")
        if (
            not isinstance(req, Request)
            or not isinstance(writer, str)
            or not hasattr(req.state, "actor")
        ):
            raise RuntimeError("Replay requires an authorized writer")
        replay: Replay = req.app.state.replay
        return await replay.run(req, writer, lambda: endpoint(*args, **kwargs))

    return wrapped


type Endpoint = Callable[..., Awaitable[Payload]]


def idempotent(
    router: APIRouter,
    method: Literal["POST", "PUT"],
    path: str,
    *,
    status_code: int = 200,
) -> Callable[[Endpoint], Endpoint]:
    """Register replay and document its request header in one operation."""

    def register(endpoint: Endpoint) -> Endpoint:
        wrapped = _wrap(endpoint)
        router.add_api_route(
            path,
            wrapped,
            methods=[method],
            status_code=status_code,
            openapi_extra={
                "x-idempotent": True,
                "parameters": [
                    {
                        "in": "header",
                        "name": "Idempotency-Key",
                        "required": False,
                        "schema": {"type": "string", "minLength": 1, "maxLength": 255},
                    }
                ],
            },
            responses={
                409: {
                    "description": "Request in flight or key reused with changed payload"
                }
            },
        )
        return wrapped

    return register
