import hashlib
import hmac
import time
from collections import Counter, defaultdict, deque
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from sqlalchemy import func, select

from ..auth.dependencies import require, store
from ..auth.router import Result, response
from ..storage.models import (
    ai_runs,
    audit_logs,
    bookmarks,
    catalog_items,
    expenses,
    habits,
    metadata,
    notes,
    now,
    prompt_templates,
)
from .hub.router import Filters, listing

router = APIRouter(prefix="/v1/system", tags=["System"])
Admin = Annotated[str, Depends(require("admin:*"))]
Reader = Annotated[str, Depends(require("system:read"))]


class Metrics:
    def __init__(self) -> None:
        self.started = time.monotonic()
        self.status: Counter[int] = Counter()
        self.times: dict[str, deque[float]] = defaultdict(lambda: deque(maxlen=1024))

    def observe(self, req: Request, status: int, began: float) -> None:
        self.status[status] += 1
        group = (
            getattr(req.scope.get("route"), "path", "/unknown").strip("/").split("/")
        )
        self.times["/".join(group[:2])].append((time.monotonic() - began) * 1000)

    def snapshot(self) -> Result:
        latency = {}
        for route, values in self.times.items():
            ordered = sorted(values)
            latency[route] = {
                f"p{p}": round(ordered[(len(ordered) * p - 1) // 100], 2)
                for p in (50, 95)
            }
        total = sum(self.status.values())
        return {
            "total_requests": total,
            "status_codes": dict(self.status),
            "error_rate": sum(n for code, n in self.status.items() if code >= 400)
            / max(total, 1),
            "latency_ms": latency,
        }


async def audit(req: Request, status: int) -> None:
    if (
        status >= 300
        or req.method not in {"POST", "PUT", "PATCH", "DELETE"}
        or not hasattr(req.state, "actor")
        or req.url.path.startswith("/v1/auth")
        or getattr(req.state, "replayed", False)
    ):
        return
    path = req.scope["route"].path
    await store(req).create(
        "audit_logs",
        {
            "actor_type": "jwt"
            if "authorization" in req.headers
            else "system"
            if req.state.actor == "system"
            else "api_key",
            "actor_id": req.state.actor,
            "action": getattr(req.state, "action", req.method + " " + path),
            "resource_type": path.split("/")[2],
            "resource_id": req.path_params.get("ident", ""),
            "request_id": req.state.id,
            "ip_address": req.client.host if req.client else "",
            "metadata": {"status": status},
        },
    )


@router.get("/metrics")
async def metrics(req: Request, _actor: Reader) -> Result:
    tables = {
        "bookmarks": bookmarks,
        "notes": notes,
        "habits": habits,
        "expenses": expenses,
        "catalog_items": catalog_items,
        "prompt_templates": prompt_templates,
        "ai_runs": ai_runs,
        "audit_logs": audit_logs,
    }
    counts: dict[str, int] = {}
    async with store(req).transaction() as conn:
        for name, tbl in tables.items():
            val = await conn.scalar(
                select(func.count()).select_from(tbl).where(tbl.c.deleted_at.is_(None))
            )
            counts[name] = int(val or 0)
    settings = req.app.state.settings
    return response(
        req,
        {
            "version": req.app.version,
            "storage_mode": settings.storage_mode,
            "cache_mode": settings.cache_mode,
            "ai_provider": settings.ai_provider,
            "counts": counts,
            **req.app.state.metrics.snapshot(),
        },
    )


@router.get("/audit")
async def audit_history(
    req: Request,
    _actor: Reader,
    action: str | None = None,
    resource_type: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
) -> Result:
    query = select(audit_logs).where(audit_logs.c.deleted_at.is_(None))
    if action:
        query = query.where(audit_logs.c.action == action)
    if resource_type:
        query = query.where(audit_logs.c.resource_type == resource_type)
    query = query.order_by(audit_logs.c.created_at.desc()).limit(limit)
    async with store(req).transaction() as conn:
        rows = (await conn.execute(query)).all()
    return response(
        req,
        {
            "items": [
                {
                    "id": r.id,
                    "actor_type": r.actor_type,
                    "actor_id": r.actor_id,
                    "action": r.action,
                    "resource_type": r.resource_type,
                    "resource_id": r.resource_id,
                    "request_id": r.request_id,
                    "metadata": r.metadata,
                    "created_at": r.created_at.isoformat(),
                }
                for r in rows
            ]
        },
    )


@router.get("/audit-logs")
async def logs(
    req: Request,
    reader: Admin,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    cursor: Annotated[str | None, Query(max_length=128)] = None,
) -> Result:
    return await listing(req, audit_logs, Filters(q="", limit=limit, cursor=cursor))


@router.post("/backup", openapi_extra={"x-idempotent": False})
async def backup(req: Request, writer: Admin) -> JSONResponse:
    tables = {}
    async with store(req).transaction() as conn:
        if conn.dialect.name == "postgresql":
            await conn.exec_driver_sql(
                "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ"
            )
        else:
            await conn.exec_driver_sql("BEGIN")
        for table in metadata.sorted_tables:
            if table.name in {
                "api_keys",
                "refresh_tokens",
                "webhooks",
                "webhook_deliveries",
                "audit_logs",
                "ai_runs",
            }:
                continue
            tables[table.name] = [
                dict(r)
                for r in (
                    await conn.execute(select(table).order_by(table.c.id))
                ).mappings()
            ]
    result = JSONResponse(
        jsonable_encoder(response(req, {"created_at": now(), "tables": tables}))
    )
    result.headers["Content-Disposition"] = "attachment; filename=nexus-backup.json"
    result.headers["X-Backup-Checksum"] = hashlib.sha256(result.body).hexdigest()
    key = req.app.state.settings.backup_secret
    if key:
        result.headers["X-Backup-Signature"] = (
            "sha256="
            + hmac.digest(key.get_secret_value().encode(), result.body, "sha256").hex()
        )
    return result
