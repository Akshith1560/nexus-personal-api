import time
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request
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
    notes,
    prompt_templates,
)

router = APIRouter(prefix="/v1/system", tags=["System"])
Reader = Annotated[str, Depends(require("system:read"))]
_STARTED_AT = time.monotonic()

_COUNT_TABLES = {
    "bookmarks": bookmarks,
    "notes": notes,
    "habits": habits,
    "expenses": expenses,
    "catalog_items": catalog_items,
    "prompt_templates": prompt_templates,
    "ai_runs": ai_runs,
    "audit_logs": audit_logs,
}


async def _table_counts(req: Request) -> dict[str, int]:
    counts: dict[str, int] = {}
    async with store(req).transaction() as conn:
        for name, tbl in _COUNT_TABLES.items():
            val = await conn.scalar(
                select(func.count()).select_from(tbl).where(tbl.c.deleted_at.is_(None))
            )
            counts[name] = int(val or 0)
    return counts


@router.get("/metrics")
async def metrics(req: Request, _actor: Reader) -> Result:
    counts = await _table_counts(req)
    settings = req.app.state.settings
    ai_configured = (
        settings.ai_provider == "openai" and bool(settings.ai_api_key)
    ) or (settings.ai_provider == "ollama" and bool(settings.ai_base_url.strip()))
    return response(
        req,
        {
            "version": req.app.version,
            "environment": settings.environment,
            "uptime_seconds": round(time.monotonic() - _STARTED_AT, 1),
            "storage_mode": settings.storage_mode,
            "cache_mode": settings.cache_mode,
            "ai_provider": settings.ai_provider,
            "ai_configured": ai_configured,
            "counts": counts,
        },
    )


@router.get("/backup/status")
async def backup_status(req: Request, _actor: Reader) -> Result:
    counts = await _table_counts(req)
    settings = req.app.state.settings
    persistent = settings.storage_mode in {"sqlite", "postgres"}
    return response(
        req,
        {
            "storage_mode": settings.storage_mode,
            "persistent": persistent,
            "total_records": sum(counts.values()),
            "counts": counts,
            "export_formats": ["json", "csv"],
            "export_endpoint": "/v1/hub/export",
            "import_endpoint": "/v1/hub/import",
            "recovery_note": (
                "Persistent database active; use SQLite online backup or pg_dump for full system recovery, and /v1/hub/export for portable personal records."
                if persistent
                else "In-memory storage mode does not survive restarts. Switch STORAGE_MODE to sqlite or postgres for durable backups."
            ),
        },
    )


@router.get("/audit")
async def audit(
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
