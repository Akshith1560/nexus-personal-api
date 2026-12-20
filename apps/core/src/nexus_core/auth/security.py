import hashlib
import secrets
from datetime import timedelta
from typing import Any

import jwt
from fastapi import HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncConnection

from ..storage.models import audit_logs, now
from ..storage.models import refresh_tokens as tokens


def digest(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def signing_key(req: Request) -> bytes:
    return str(req.app.state.settings.jwt_secret.get_secret_value()).encode()


def denied() -> HTTPException:
    return HTTPException(401, "Invalid or expired credentials")


async def audit(conn: AsyncConnection, req: Request, action: str, target: str) -> None:
    await conn.execute(
        audit_logs.insert().values(
            actor_type="jwt" if "authorization" in req.headers else "api_key",
            actor_id=req.state.actor,
            action=action,
            resource_type="auth",
            resource_id=target,
            request_id=req.state.id,
            ip_address=req.client.host if req.client else "",
            metadata={},
        )
    )


async def issue(conn: AsyncConnection, req: Request, subject: str) -> dict[str, Any]:
    raw = secrets.token_urlsafe(48)
    stamp = now()
    ident = (
        await conn.execute(
            tokens.insert()
            .values(
                subject=subject,
                scopes=["admin:*"],
                token_hash=digest(raw),
                expires_at=stamp + timedelta(days=7),
            )
            .returning(tokens.c.id)
        )
    ).scalar_one()
    access = jwt.encode(
        {
            "sub": subject.split(":")[-1],
            "jti": ident,
            "iat": stamp,
            "exp": stamp + timedelta(minutes=15),
            "iss": "nexus",
            "aud": "nexus-core",
        },
        signing_key(req),
        algorithm="HS256",
    )
    await audit(conn, req, "session.issue", ident)
    return {
        "access_token": access,
        "refresh_token": raw,
        "token_type": "bearer",
        "expires_in": 900,
    }
