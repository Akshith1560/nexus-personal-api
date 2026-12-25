import secrets
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select

from ...auth.dependencies import require, store
from ...auth.router import Result, response
from ...auth.security import audit, digest
from ...middleware.idempotency import idempotent
from ...storage.models import now, webhook_deliveries, webhooks
from .crypto import encrypt_secret, master_key_bytes
from .outbox import dispatch_pending, validate_target_url

router = APIRouter(prefix="/v1/system/webhooks", tags=["System"])
Admin = Annotated[str, Depends(require("admin:*"))]
Reader = Annotated[str, Depends(require("system:read"))]


class NewWebhook(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)
    target_url: str = Field(min_length=8, max_length=2048)
    events: list[str] = Field(min_length=1, max_length=32)
    is_active: bool = Field(default=True, strict=True)


class DispatchRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    limit: int = Field(default=20, ge=1, le=100, strict=True)


def _public_webhook(row: Any) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "target_url": row["target_url"],
        "events": list(row["events"]),
        "is_active": bool(row["is_active"]),
        "created_at": row["created_at"].isoformat(),
        "updated_at": row["updated_at"].isoformat(),
    }


@idempotent(router, "POST", "", status_code=201)
async def create_webhook(req: Request, body: NewWebhook, writer: Admin) -> Result:
    settings = req.app.state.settings
    target = validate_target_url(
        body.target_url, allow_loopback=settings.webhook_allow_loopback_for_tests
    )
    raw_secret = "whsec_" + secrets.token_urlsafe(36)
    ciphertext = encrypt_secret(raw_secret, master_key_bytes(settings))
    async with store(req).transaction() as conn:
        row = (
            (
                await conn.execute(
                    webhooks.insert()
                    .values(
                        name=body.name,
                        target_url=target,
                        secret_hash=digest(raw_secret),
                        secret_ciphertext=ciphertext,
                        events=body.events,
                        is_active=body.is_active,
                    )
                    .returning(webhooks)
                )
            )
            .mappings()
            .one()
        )
        await audit(conn, req, "webhook.create", str(row["id"]))
    data = _public_webhook(row)
    data["secret"] = raw_secret
    return response(req, data)


@router.get("")
async def list_webhooks(req: Request, _reader: Reader) -> Result:
    async with store(req).transaction() as conn:
        rows = (
            (
                await conn.execute(
                    select(webhooks)
                    .where(webhooks.c.deleted_at.is_(None))
                    .order_by(webhooks.c.created_at.desc())
                )
            )
            .mappings()
            .all()
        )
    return response(req, {"items": [_public_webhook(r) for r in rows]})


@router.delete("/{webhook_id}")
async def delete_webhook(req: Request, webhook_id: str, _writer: Admin) -> Result:
    async with store(req).transaction() as conn:
        updated = (
            await conn.execute(
                webhooks.update()
                .where(webhooks.c.id == webhook_id, webhooks.c.deleted_at.is_(None))
                .values(deleted_at=now(), is_active=False)
                .returning(webhooks.c.id)
            )
        ).scalar_one_or_none()
        if not updated:
            raise HTTPException(404, "Webhook not found")
        await audit(conn, req, "webhook.delete", webhook_id)
    return response(req, {"deleted": True})


@router.get("/{webhook_id}/deliveries")
async def list_deliveries(
    req: Request,
    webhook_id: str,
    _reader: Reader,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
) -> Result:
    async with store(req).transaction() as conn:
        exists = await conn.scalar(
            select(webhooks.c.id).where(
                webhooks.c.id == webhook_id, webhooks.c.deleted_at.is_(None)
            )
        )
        if not exists:
            raise HTTPException(404, "Webhook not found")
        rows = (
            (
                await conn.execute(
                    select(webhook_deliveries)
                    .where(
                        webhook_deliveries.c.webhook_id == webhook_id,
                        webhook_deliveries.c.deleted_at.is_(None),
                    )
                    .order_by(webhook_deliveries.c.created_at.desc())
                    .limit(limit)
                )
            )
            .mappings()
            .all()
        )
    return response(
        req,
        {
            "items": [
                {
                    "id": r["id"],
                    "webhook_id": r["webhook_id"],
                    "event_type": r["event_type"],
                    "status_code": r["status_code"],
                    "attempts": r["attempts"],
                    "next_retry_at": r["next_retry_at"].isoformat()
                    if r["next_retry_at"]
                    else None,
                    "delivered_at": r["delivered_at"].isoformat()
                    if r["delivered_at"]
                    else None,
                    "last_error": r["last_error"],
                    "created_at": r["created_at"].isoformat(),
                }
                for r in rows
            ]
        },
    )


@idempotent(router, "POST", "/{webhook_id}/test", status_code=201)
async def enqueue_test(req: Request, webhook_id: str, writer: Admin) -> Result:
    async with store(req).transaction() as conn:
        hook = (
            (
                await conn.execute(
                    select(webhooks).where(
                        webhooks.c.id == webhook_id,
                        webhooks.c.deleted_at.is_(None),
                        webhooks.c.is_active.is_(True),
                    )
                )
            )
            .mappings()
            .first()
        )
        if not hook:
            raise HTTPException(404, "Webhook not found")
        delivery_id = (
            await conn.execute(
                webhook_deliveries.insert()
                .values(
                    webhook_id=webhook_id,
                    event_type="webhook.test",
                    payload={"webhook_id": webhook_id, "test": True},
                    attempts=0,
                    next_retry_at=now(),
                )
                .returning(webhook_deliveries.c.id)
            )
        ).scalar_one()
        await audit(conn, req, "webhook.test", webhook_id)
    return response(
        req,
        {
            "delivery_id": str(delivery_id),
            "webhook_id": webhook_id,
            "event_type": "webhook.test",
            "queued": True,
        },
    )


@idempotent(router, "POST", "/dispatch")
async def dispatch_outbox(
    req: Request,
    writer: Admin,
    body: DispatchRequest | None = None,
) -> Result:
    limit = body.limit if body else 20
    stats = await dispatch_pending(store(req), req.app.state.settings, limit=limit)
    return response(req, stats)
