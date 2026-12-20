import json
import logging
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
from fastapi.responses import JSONResponse
from scalar_fastapi import get_scalar_api_reference
from starlette.exceptions import HTTPException

from .cache.factory import cache
from .config import Settings
from .middleware.idempotency import Replay
from .storage.factory import storage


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

    app = FastAPI(title="Nexus Personal API", version="1.0.0", lifespan=lifespan)
    windows: TTLCache[str, deque[float]] = TTLCache(10000, 60)
    replay = Replay()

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
        supplied = req.headers.get("x-request-id", "")
        req.state.id = (
            supplied
            if re.fullmatch(r"[\w.-]{1,80}", supplied, re.ASCII)
            else "req_" + uuid4().hex
        )
        peer = req.client.host if req.client else "unknown"
        now = time.monotonic()
        hits = windows.get(peer, deque())
        while hits and hits[0] <= now - 60:
            hits.popleft()
        res: Response
        if len(hits) >= settings.rate_limit_rpm:
            res = problem(req, 429, "Too Many Requests", "Request limit reached.")
        else:
            hits.append(now)
            windows[peer] = hits
            try:
                res = await replay.handle(req, next_handler, problem)
            except Exception:
                logging.getLogger(__name__).exception("Request failed %s", req.state.id)
                res = problem(req, 500, "Internal Server Error", "Request failed.")
        res.headers.update(
            {
                "X-Request-ID": req.state.id,
                "X-Content-Type-Options": "nosniff",
                "X-Frame-Options": "DENY",
                "Referrer-Policy": "no-referrer",
            }
        )
        logging.getLogger("uvicorn.error").info(
            json.dumps(
                {
                    "request_id": req.state.id,
                    "method": req.method,
                    "status": res.status_code,
                }
            )
        )
        return res

    def envelope(req: Request, data: dict[str, str]) -> dict[str, Any]:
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
    @app.get("/ready")
    async def health(req: Request) -> dict[str, Any]:
        return envelope(req, {"status": "ok"})

    @app.get("/scalar", include_in_schema=False)
    async def scalar() -> Response:
        return get_scalar_api_reference(openapi_url="/openapi.json", title=app.title)

    return app


app = create_app(Settings())
