"""Replay JSON results only after FastAPI resolves the route's writer dependency."""

import hashlib
import json
from collections.abc import Awaitable, Callable
from functools import wraps
from typing import Any, Literal

from cachetools import TTLCache
from fastapi import APIRouter, HTTPException, Request

type Payload = dict[str, Any]


class Replay:
    def __init__(self) -> None:
        self.cache: TTLCache[bytes, tuple[bytes, Payload]] = TTLCache(1024, 86400)
        self.busy: set[bytes] = set()

    async def run(
        self, req: Request, actor: str, execute: Callable[[], Awaitable[Payload]]
    ) -> Payload:
        key = req.headers.get("idempotency-key")
        if key is None:
            return await execute()
        if not key.strip() or len(key) > 255:
            raise HTTPException(422, "Invalid Idempotency-Key")
        identity = [actor, req.method, req.url.path, req.url.query, key]
        slot = hashlib.sha256(json.dumps(identity).encode()).digest()
        digest = hashlib.sha256(await req.body()).digest()
        hit = self.cache.get(slot)
        if slot in self.busy or (hit and digest != hit[0]):
            raise HTTPException(409, "Idempotency key in use or payload changed.")
        if hit:
            req.state.replayed = True
            return hit[1]
        self.busy.add(slot)
        try:
            result = await execute()
            self.cache[slot] = (digest, result)
            return result
        finally:
            self.busy.remove(slot)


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
        return endpoint

    return register
