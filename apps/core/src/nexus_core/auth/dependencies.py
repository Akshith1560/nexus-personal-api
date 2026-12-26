from collections.abc import Awaitable, Callable
from secrets import compare_digest

import jwt
from fastapi import HTTPException, Request, Security
from fastapi.security import APIKeyHeader, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncConnection

from ..storage.models import api_keys as keys
from ..storage.models import now
from ..storage.models import refresh_tokens as tokens
from ..storage.sql import SQLStore
from .models import Scope
from .security import denied, digest, signing_key


def store(req: Request) -> SQLStore:
    result: SQLStore = req.app.state.store
    return result


def master(req: Request) -> str | None:
    secret = req.app.state.settings.master_api_key
    return "master-" + digest(secret.get_secret_value()) if secret else None


async def active(conn: AsyncConnection, req: Request, actor: str) -> list[str]:
    if actor == master(req):
        return ["admin:*"]
    row = (
        await conn.execute(
            keys.update()
            .where(
                keys.c.id == actor,
                keys.c.deleted_at.is_(None),
                keys.c.revoked_at.is_(None),
                keys.c.expires_at.is_(None) | (keys.c.expires_at > now()),
            )
            .values(last_used_at=now())
            .returning(keys.c.scopes, keys.c.rate_limit_rpm)
        )
    ).first()
    if not row:
        raise denied()
    req.state.key_limit = row.rate_limit_rpm
    return list(row.scopes)


def require(scope: Scope) -> Callable[[Request], Awaitable[str]]:
    async def authorize(
        req: Request,
        _key: object = Security(APIKeyHeader(name="X-API-Key", auto_error=False)),
        _jwt: object = Security(HTTPBearer(auto_error=False)),
    ) -> str:
        key = req.headers.get("x-api-key")
        bearer = req.headers.get("authorization", "")
        async with store(req).transaction() as conn:
            if key and not bearer:
                root = master(req)
                if root and compare_digest(root, "master-" + digest(key)):
                    actor = root
                else:
                    row = (
                        await conn.execute(
                            select(keys.c.id, keys.c.key_hash).where(
                                keys.c.key_hash == digest(key)
                            )
                        )
                    ).first()
                    if not row or not compare_digest(row.key_hash, digest(key)):
                        raise denied()
                    actor = row.id
            elif bearer.lower().startswith("bearer ") and not key:
                try:
                    claims = jwt.decode(
                        bearer[7:],
                        signing_key(req),
                        algorithms=["HS256"],
                        issuer="nexus",
                        audience="nexus-core",
                        options={"require": ["exp", "iat", "jti", "sub"]},
                    )
                except jwt.InvalidTokenError as exc:
                    raise denied() from exc
                session = await conn.scalar(
                    select(tokens.c.subject).where(
                        tokens.c.id == claims["jti"],
                        tokens.c.revoked_at.is_(None),
                        tokens.c.expires_at > now(),
                    )
                )
                if not session or session.split(":")[-1] != claims["sub"]:
                    raise denied()
                actor = session.split(":")[0]
            else:
                raise denied()
            scopes = await active(conn, req, actor)
        req.state.scopes = scopes
        req.state.actor = "master" if actor.startswith("master-") else actor
        if hasattr(req.state, "key_limit"):
            req.app.state.check_limit(req, actor, req.state.key_limit)
        if scope not in scopes and "admin:*" not in scopes:
            raise HTTPException(403, "Insufficient scope")
        return str(actor)

    return authorize
