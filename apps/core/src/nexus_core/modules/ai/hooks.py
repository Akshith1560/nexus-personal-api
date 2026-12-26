import asyncio
import hmac
import json
from datetime import timedelta
from typing import Annotated, Literal
from uuid import uuid4

from aiohttp import ClientError, ClientSession, DummyCookieJar, TCPConnector
from fastapi import APIRouter, Depends, HTTPException, Request, Security
from fastapi.security import APIKeyHeader
from pydantic import Field, HttpUrl, ValidationError
from sqlalchemy import delete, select

from ...auth.dependencies import store
from ...auth.router import Result, response
from ...auth.security import digest
from ...middleware.idempotency import idempotent
from ...storage.models import (
    live_status,
    now,
    refresh_tokens,
)
from ...storage.models import webhook_deliveries as deliveries
from ...storage.models import webhooks as hooks
from .. import profile
from ..hub import router as hub
from ..hub.enrich import public_socket
from .prompts import Admin

router = APIRouter(prefix="/v1/ai", tags=["Automation"])
type Event = Literal[
    "profile.status.updated",
    "hub.bookmark.created",
    "hub.habit.checked_in",
    "catalog.item.completed",
]


class Hook(hub.Strict):
    name: hub.Title
    target_url: HttpUrl
    events: list[Event] = Field(min_length=1, max_length=4)


def signing(req: Request, ident: str) -> str:
    key = req.app.state.settings.webhook_secret
    if not key:
        raise HTTPException(503, "Webhook signing is disabled")
    return hmac.digest(key.get_secret_value().encode(), ident.encode(), "sha256").hex()


@router.post("/webhooks", status_code=201, openapi_extra={"x-idempotent": False})
async def register(req: Request, body: Hook, writer: Admin) -> Result:
    url = body.target_url
    if (
        url.scheme != "https"
        or url.port != 443
        or url.username
        or url.password
        or url.query
        or url.fragment
    ):
        raise HTTPException(
            422, "Use an HTTPS destination without credentials, query or fragment"
        )
    ident = str(uuid4())
    secret = signing(req, ident)
    await store(req).create(
        "webhooks",
        body.model_dump(mode="json")
        | {"id": ident, "secret_hash": digest(secret), "is_active": True},
    )
    return response(req, {"id": ident, "signing_secret": secret})


@router.get("/webhooks")
async def index(req: Request, reader: Admin) -> Result:
    async with store(req).transaction() as conn:
        rows = await conn.execute(
            select(hooks.c.id, hooks.c.name, hooks.c.events, hooks.c.created_at)
            .where(hooks.c.deleted_at.is_(None))
            .order_by(hooks.c.created_at.desc())
        )
        return response(req, [dict(r) for r in rows.mappings()])


@router.delete("/webhooks/{ident}")
async def remove(req: Request, ident: str, writer: Admin) -> Result:
    if not await store(req).delete("webhooks", ident):
        raise HTTPException(404, "Unknown webhook")
    return response(req, {"deleted": True})


async def verify(
    req: Request,
    signature: Annotated[
        str | None,
        Security(
            APIKeyHeader(
                name="X-Hub-Signature-256", scheme_name="Signature", auto_error=False
            )
        ),
    ],
    secret: Annotated[
        str | None,
        Security(
            APIKeyHeader(
                name="X-Webhook-Secret", scheme_name="HookSecret", auto_error=False
            )
        ),
    ],
) -> str:
    key = req.app.state.settings.inbound_secret
    if not key:
        raise HTTPException(503, "Inbound webhooks are disabled")
    raw = key.get_secret_value().encode()
    expected = "sha256=" + hmac.digest(raw, await req.body(), "sha256").hex()
    if not (
        hmac.compare_digest(expected.encode(), (signature or "").encode())
        or hmac.compare_digest(raw, (secret or "").encode())
    ):
        raise HTTPException(401, "Invalid webhook signature")
    req.state.actor = "system"
    return "inbound"


class Incoming(hub.Strict):
    action: Literal["status", "bookmark", "note"]
    data: Result


@idempotent(router, "POST", "/webhooks/inbound/{source}")
async def inbound(
    req: Request, source: str, writer: Annotated[str, Depends(verify)], body: Incoming
) -> Result:
    try:
        if body.action == "status":
            return await profile.update(
                req, profile.Status.model_validate(body.data), writer
            )
        if body.action == "bookmark":
            return await hub.add_bookmark(
                req, writer, hub.Bookmark.model_validate(body.data)
            )
        return await hub.add_note(req, writer, hub.Note.model_validate(body.data))
    except ValidationError as exc:
        raise HTTPException(422, "Invalid webhook data") from exc


async def send(url: str, secret: str, body: bytes) -> int:
    signature = hmac.digest(secret.encode(), body, "sha256").hex()
    async with (
        asyncio.timeout(4),
        ClientSession(
            connector=TCPConnector(socket_factory=public_socket),
            trust_env=False,
            cookie_jar=DummyCookieJar(),
            auto_decompress=False,
        ) as client,
        client.post(
            url,
            data=body,
            headers={
                "Content-Type": "application/json",
                "X-Nexus-Signature": "sha256=" + signature,
            },
            allow_redirects=False,
        ) as res,
    ):
        return res.status


async def deliver(req: Request) -> int:
    c = deliveries.c
    due = deliveries.update().where(
        c.delivered_at.is_(None), c.next_retry_at <= now(), c.attempts < 4
    )
    async with store(req).transaction() as conn:
        ids = (
            (
                await conn.execute(
                    select(c.id)
                    .where(
                        c.delivered_at.is_(None),
                        c.next_retry_at <= now(),
                        c.attempts < 4,
                    )
                    .order_by(c.next_retry_at)
                    .limit(10)
                )
            )
            .scalars()
            .all()
        )
    attempted = 0
    for ident in ids:
        async with store(req).transaction() as conn:
            row = (
                (
                    await conn.execute(
                        due.where(c.id == ident)
                        .values(
                            attempts=c.attempts + 1,
                            next_retry_at=now() + timedelta(minutes=2),
                        )
                        .returning(deliveries)
                    )
                )
                .mappings()
                .first()
            )
        if not row:
            continue
        hook = await store(req).get("webhooks", row.webhook_id)
        key = signing(req, row.webhook_id)
        status = None
        retry = None
        if (
            hook
            and hook["is_active"]
            and hmac.compare_digest(hook["secret_hash"], digest(key))
        ):
            attempted += 1
            body = json.dumps(
                {"event": row.event_type, "delivery_id": ident, "data": row.payload},
                sort_keys=True,
            ).encode()
            try:
                status = await send(hook["target_url"], key, body)
            except (ClientError, ValueError, OSError, TimeoutError):
                status = None
            if row.attempts < 4:
                retry = now() + timedelta(seconds=30 * 2 ** (row.attempts - 1))
        ok = status is not None and 200 <= status < 300
        await store(req).update(
            "webhook_deliveries",
            ident,
            {
                "status_code": status,
                "next_retry_at": None if ok else retry,
                "delivered_at": now() if ok else None,
            },
        )
    return attempted


async def cron(
    req: Request,
    secret: Annotated[
        str | None,
        Security(
            APIKeyHeader(
                name="X-Cron-Secret", scheme_name="CronSecret", auto_error=False
            )
        ),
    ],
) -> str:
    key = req.app.state.settings.cron_secret
    if not key or not hmac.compare_digest(
        key.get_secret_value().encode(), (secret or "").encode()
    ):
        raise HTTPException(401, "Invalid cron secret")
    req.state.actor = "system"
    return "cron"


@idempotent(router, "POST", "/cron/tick")
async def tick(req: Request, writer: Annotated[str, Depends(cron)]) -> Result:
    async with store(req).transaction() as conn:
        await conn.execute(
            live_status.update()
            .where(live_status.c.expires_at <= now())
            .values(state="offline", message="", activity_meta={}, expires_at=None)
        )
        await conn.execute(
            delete(refresh_tokens).where(
                refresh_tokens.c.expires_at < now() - timedelta(days=7)
            )
        )
    return response(
        req,
        {
            "attempted": await deliver(req)
            if req.app.state.settings.allow_webhook_delivery
            else 0
        },
    )
