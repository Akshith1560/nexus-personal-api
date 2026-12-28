import asyncio
import json
import logging
import math
import re
import time
from collections import deque
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from cachetools import TTLCache
from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from scalar_fastapi import get_scalar_api_reference
from starlette.exceptions import HTTPException

from .auth.router import router
from .cache.factory import cache
from .config import Settings
from .contract import NexusAPI
from .middleware.idempotency import Replay
from .modules import catalog, profile, system
from .modules.ai import hooks, prompts, tools
from .modules.ai import router as ai
from .modules.hub.expenses import router as expenses_router
from .modules.hub.habits import router as habits_router
from .modules.hub.router import router as hub_router
from .modules.hub.transfer import router as transfer_router
from .storage.factory import storage


def _client_ip(req: Request, trusted_proxy_hops: int) -> str:
    peer = req.client.host if req.client else "unknown"
    if trusted_proxy_hops <= 0:
        return peer
    forwarded = req.headers.get("x-forwarded-for", "")
    hops = [part.strip() for part in forwarded.split(",") if part.strip()]
    if not hops:
        return peer
    return hops[max(0, len(hops) - trusted_proxy_hops)]


def problem(req: Request, status: int, title: str, detail: str) -> JSONResponse:
    return JSONResponse(
        {
            "type": "about:blank",
            "title": title,
            "status": status,
            "detail": detail,
            "instance": req.url.path,
            "request_id": req.state.id,
        },
        status_code=status,
        media_type="application/problem+json",
    )


def create_app(settings: Settings) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        store = storage(settings)
        backend = cache(settings)
        try:
            await store.start()
            await backend.get("ready")
            app.state.store = store
            app.state.cache = backend
            yield
        finally:
            await backend.close()
            await store.close()

    app = NexusAPI(title="Nexus Personal API", version="1.0.0", lifespan=lifespan)
    windows: TTLCache[str, deque[float]] = TTLCache(10000, 60)
    app.state.settings = settings
    app.state.metrics = system.Metrics()
    for module in (ai, prompts, tools, hooks, system):
        app.include_router(module.router)
    app.include_router(router)
    app.include_router(profile.router)
    app.include_router(catalog.router)
    app.include_router(hub_router)
    app.include_router(habits_router)
    app.include_router(expenses_router)
    app.include_router(transfer_router)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST", "DELETE", "PUT", "PATCH"],
        allow_headers=["Authorization", "X-API-Key", "Content-Type", "Idempotency-Key"],
    )

    def check_limit(req: Request, identity: str, limit: int) -> None:
        current = time.monotonic()
        hits = windows.get(identity, deque())
        while hits and hits[0] <= current - 60:
            hits.popleft()
        allowed = len(hits) < limit
        if allowed:
            hits.append(current)
            windows[identity] = hits
        delay = math.ceil(60 + hits[0] - current)
        req.state.limits = {
            "X-RateLimit-Limit": str(limit),
            "X-RateLimit-Remaining": str(max(0, limit - len(hits))),
            "X-RateLimit-Reset": str(int(time.time()) + delay),
        }
        if not allowed:
            req.state.limits["Retry-After"] = str(delay)
            raise HTTPException(429, "Request limit reached.")

    app.state.check_limit = check_limit
    app.state.replay = Replay()

    @app.exception_handler(HTTPException)
    async def http_error(req: Request, error: HTTPException) -> Response:
        from http import HTTPStatus

        result = problem(
            req,
            error.status_code,
            HTTPStatus(error.status_code).phrase,
            str(error.detail),
        )
        result.headers.update(error.headers or {})
        return result

    @app.exception_handler(RequestValidationError)
    async def invalid(req: Request, error: RequestValidationError) -> Response:
        return problem(
            req,
            422,
            "Validation Failed",
            "One or more fields failed schema validation.",
        )

    @app.middleware("http")
    async def protect(
        req: Request, next_handler: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        began = time.monotonic()
        supplied = req.headers.get("x-request-id", "")
        req.state.id = (
            supplied
            if re.fullmatch(r"[\w.-]{1,80}", supplied, re.ASCII)
            else "req_" + uuid4().hex
        )
        peer = _client_ip(req, settings.trusted_proxy_hops)
        auth = req.url.path.startswith("/v1/auth")
        try:
            check_limit(req, "ip:" + peer, settings.rate_limit_rpm)
            raw_length = req.headers.get("content-length")
            if raw_length is not None:
                try:
                    content_length = int(raw_length)
                except ValueError:
                    raise HTTPException(400, "Invalid Content-Length header.") from None
                if content_length < 0:
                    raise HTTPException(400, "Invalid Content-Length header.")
                if content_length > settings.max_request_bytes:
                    raise HTTPException(413, "Request payload too large.")
            if req.url.path.startswith("/v1/ai/"):
                check_limit(req, "ai:" + peer, 20)
            res = await next_handler(req)
            try:
                await system.audit(req, res.status_code)
            except Exception:  # noqa: BLE001 - never retry an already committed write
                logging.getLogger(__name__).error("Audit failed %s", req.state.id)
        except HTTPException as exc:
            res = await http_error(req, exc)
        except Exception:  # noqa: BLE001 - redact exception payloads at the HTTP boundary
            logging.getLogger(__name__).error("Request failed %s", req.state.id)
            res = problem(req, 500, "Internal Server Error", "Request failed.")
        app.state.metrics.observe(req, res.status_code, began)
        if getattr(req.state, "replayed", False):
            res.headers["X-Idempotent-Replay"] = "true"
        if auth or req.url.path in {"/ready", "/health"}:
            res.headers["Cache-Control"] = "no-store"
        if req.url.path.startswith(("/v1/catalog", "/v1/hub", "/v1/ai", "/v1/system")):
            res.headers["Cache-Control"] = "private, no-store"
        res.headers.update(req.state.limits)
        res.headers["Strict-Transport-Security"] = "max-age=31536000"
        res.headers.update(
            {
                "X-Request-ID": req.state.id,
                "X-Content-Type-Options": "nosniff",
                "X-Frame-Options": "DENY",
                "Referrer-Policy": "no-referrer",
                "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
            }
        )
        duration_ms = round((time.monotonic() - began) * 1000, 2)
        logging.getLogger("uvicorn.error").info(
            json.dumps(
                {
                    "request_id": req.state.id,
                    "method": req.method,
                    "status": res.status_code,
                    "duration_ms": duration_ms,
                }
            )
        )
        return res

    def envelope(req: Request, data: dict[str, Any]) -> dict[str, Any]:
        return {
            "data": data,
            "meta": {
                "request_id": req.state.id,
                "timestamp": datetime.now(UTC).isoformat(),
                "version": app.version,
            },
        }

    @app.get("/")
    async def discovery(req: Request) -> dict[str, Any]:
        return envelope(
            req,
            {
                "health": "/health",
                "docs": "/docs",
                "scalar": "/scalar",
                "openapi": "/openapi.json",
            },
        )

    @app.get("/health")
    async def health(req: Request) -> dict[str, Any]:
        return envelope(
            req,
            {
                "status": "ok",
                "version": app.version,
                "uptime_seconds": int(time.monotonic() - app.state.metrics.started),
            },
        )

    @app.get("/ready", responses={503: {"description": "Dependency unavailable"}})
    async def ready(req: Request) -> dict[str, Any]:
        try:
            async with asyncio.timeout(2):
                await req.app.state.store.check()
                await req.app.state.cache.get("ready")
        except Exception:  # noqa: BLE001 - fail closed for any dependency error
            raise HTTPException(503, "Dependency unavailable") from None
        return envelope(
            req,
            {
                "status": "ok",
                "storage_mode": settings.storage_mode,
                "cache_mode": settings.cache_mode,
                "ai_provider": settings.ai_provider,
            },
        )

    @app.get("/scalar", include_in_schema=False)
    async def scalar() -> Response:
        return get_scalar_api_reference(openapi_url="/openapi.json", title=app.title)

    return app


app = create_app(Settings())
