import hashlib
import json
from collections.abc import Awaitable, Callable

from cachetools import TTLCache
from fastapi import Request, Response

from ..auth.dependencies import require


class Replay:
    def __init__(self) -> None:
        self.cache: TTLCache[bytes, tuple[bytes, bytes, int, dict[str, str]]] = (
            TTLCache(1024, 86400)
        )
        self.busy: set[bytes] = set()

    async def handle(
        self,
        req: Request,
        send: Callable[[Request], Awaitable[Response]],
        problem: Callable[..., Response],
    ) -> Response:
        key = req.headers.get("idempotency-key")
        if not key or req.method not in {"POST", "PUT"}:
            return await send(req)
        identity = [
            req.headers.get(h) for h in ("authorization", "x-api-key", "cookie")
        ]
        if not any(identity):
            identity.append(req.client.host if req.client else "")
        slot = hashlib.sha256(
            json.dumps([identity, req.method, str(req.url), key]).encode()
        ).digest()
        digest = hashlib.sha256(await req.body()).digest()
        hit = self.cache.get(slot)
        if slot in self.busy or (hit and digest != hit[0]):
            return problem(
                req, 409, "Conflict", "Idempotency key in use or payload changed."
            )
        if hit:
            if req.url.path == "/v1/catalog":
                await require("catalog:write")(req)
            if req.url.path == "/v1/profile/status":
                await require("profile:write")(req)
            return Response(hit[1], hit[2], {**hit[3], "X-Idempotent-Replay": "true"})
        self.busy.add(slot)
        try:
            result = await send(req)
            if (
                not 200 <= result.status_code < 300
                or "application/json" not in result.headers.get("content-type", "")
                or "set-cookie" in result.headers
            ):
                return result
            if not hasattr(result, "body_iterator"):
                return result
            body = b"".join([part async for part in result.body_iterator])
            self.cache[slot] = (digest, body, result.status_code, dict(result.headers))
            return Response(body, result.status_code, dict(result.headers))
        finally:
            self.busy.remove(slot)
