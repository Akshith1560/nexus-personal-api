import base64
import secrets
import string
from datetime import UTC
from typing import Annotated, Any, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select

from ..storage.models import api_keys as keys
from ..storage.models import now
from ..storage.models import refresh_tokens as tokens
from .dependencies import active, require, store
from .models import NewKey, Refresh
from .security import audit, denied, digest, issue

router = APIRouter(prefix="/v1/auth", tags=["Authentication"])
Admin = Annotated[str, Depends(require("admin:*"))]
type Result = dict[str, Any]


def response(req: Request, data: Any) -> Result:
    return {
        "data": data,
        "meta": {
            "request_id": req.state.id,
            "version": req.app.version,
            "timestamp": now(),
        },
    }


@router.post("/keys", status_code=201)
async def create(req: Request, body: NewKey, admin: Admin) -> Result:
    raw = "napi_live_" + "".join(
        secrets.choice(string.ascii_letters + string.digits) for _ in range(32)
    )
    values = body.model_dump()
    if body.expires_at:
        values["expires_at"] = body.expires_at.astimezone(UTC)
    async with store(req).transaction() as conn:
        ident = await conn.scalar(
            keys.insert()
            .values(**values, key_hash=digest(raw), key_prefix=raw[:14])
            .returning(keys.c.id)
        )
        await audit(conn, req, "key.create", str(ident))
    return response(req, {"id": ident, "key": raw})


@router.get("/keys")
async def listing(
    req: Request,
    admin: Admin,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    cursor: str | None = None,
    q: str = "",
    sort: Literal["created_at", "-created_at"] = "-created_at",
    include_deleted: bool = False,
) -> Result:
    desc = sort.startswith("-")
    stmt = select(*[c for c in keys.c if c.name != "key_hash"])
    if not include_deleted:
        stmt = stmt.where(keys.c.deleted_at.is_(None))
    if q:
        stmt = stmt.where(keys.c.name.icontains(q, autoescape=True))
    async with store(req).transaction() as conn:
        if cursor:
            try:
                marker = base64.b64decode(cursor, altchars=b"-_", validate=True).decode(
                    "ascii"
                )
            except ValueError as exc:
                raise HTTPException(422, "Invalid cursor") from exc
            stamp = await conn.scalar(
                select(keys.c.created_at).where(keys.c.id == marker)
            )
            if stamp is None:
                raise HTTPException(422, "Invalid cursor")
            earlier = keys.c.created_at < stamp if desc else keys.c.created_at > stamp
            stmt = stmt.where(
                earlier | ((keys.c.created_at == stamp) & (keys.c.id > marker))
            )
        rows = await conn.execute(
            stmt.order_by(
                keys.c.created_at.desc() if desc else keys.c.created_at, keys.c.id
            ).limit(limit + 1)
        )
        data = [dict(row) for row in rows.mappings()]
        more = len(data) > limit
        result = response(req, data[:limit])
        result["meta"]["pagination"] = {
            "limit": limit,
            "has_more": more,
            "next_cursor": base64.urlsafe_b64encode(
                data[limit - 1]["id"].encode()
            ).decode()
            if more
            else None,
        }
        return result


@router.delete("/keys/{ident}")
async def remove(req: Request, ident: str, admin: Admin) -> Result:
    async with store(req).transaction() as conn:
        if not await conn.scalar(
            keys.update()
            .where(keys.c.id == ident, keys.c.revoked_at.is_(None))
            .values(revoked_at=now())
            .returning(keys.c.id)
        ):
            raise HTTPException(404, "Active key not found")
        await audit(conn, req, "key.revoke", ident)
    return response(req, {"revoked": True})


@router.post("/token")
async def exchange(req: Request, admin: Admin) -> Result:
    if "x-api-key" not in req.headers:
        raise denied()
    async with store(req).transaction() as conn:
        return response(req, await issue(conn, req, f"{admin}:{uuid4()}"))


async def consume(req: Request, body: Refresh, rotate: bool) -> Result:
    fingerprint = digest(body.refresh_token)
    async with store(req).transaction() as conn:
        row = (
            await conn.execute(
                tokens.update()
                .where(
                    tokens.c.token_hash == fingerprint,
                    tokens.c.revoked_at.is_(None),
                    tokens.c.expires_at > now(),
                )
                .values(revoked_at=now())
                .returning(tokens.c.subject, tokens.c.id)
            )
        ).first()
        if row:
            actor = row.subject.split(":")[0]
            req.state.actor = "master" if actor.startswith("master-") else actor
            await audit(
                conn, req, "session.rotate" if rotate else "session.revoke", row.id
            )
            if rotate:
                await active(conn, req, actor)
                return response(req, await issue(conn, req, row.subject))
            return response(req, {"revoked": True})
        family = await conn.scalar(
            select(tokens.c.subject).where(
                tokens.c.token_hash == fingerprint, tokens.c.revoked_at.is_not(None)
            )
        )
        if family:
            await conn.execute(
                tokens.update()
                .where(tokens.c.subject == family, tokens.c.revoked_at.is_(None))
                .values(revoked_at=now())
            )
            req.state.actor = "session"
            await audit(conn, req, "session.reuse", family.split(":")[-1])
    # Commit family revocation before raising.
    raise denied()


@router.post("/refresh")
async def refresh(req: Request, body: Refresh) -> Result:
    return await consume(req, body, True)


@router.post("/revoke")
async def revoke(req: Request, body: Refresh) -> Result:
    return await consume(req, body, False)
