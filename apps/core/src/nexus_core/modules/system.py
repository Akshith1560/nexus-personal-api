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
