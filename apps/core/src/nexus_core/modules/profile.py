import hashlib
import json
from datetime import timedelta
from time import monotonic
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, HttpUrl
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from ..auth.dependencies import require, store
from ..auth.router import Result, response
from ..middleware.idempotency import idempotent
from ..storage.models import metadata, now
from .webhooks.outbox import enqueue_event

router = APIRouter(prefix="/v1/profile", tags=["Profile"])
Writer = Annotated[str, Depends(require("profile:write"))]
started = monotonic()


class Profile(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    display_name: str = Field(default="Nexus", min_length=1, max_length=120)
    headline: str = Field(default="", max_length=240)
    bio: str = Field(default="", max_length=4000)
    location: str = ""
    avatar_url: HttpUrl | Literal[""] = ""
    links: list[dict[str, str]] = []
    skills: list[str] = []
    projects: list[dict[str, Any]] = []
    resume_json: dict[str, Any] = {}


class Status(BaseModel):
    model_config = ConfigDict(extra="forbid")
    state: Literal["coding", "building", "gaming", "listening", "away", "offline"]
    message: str = Field(default="", max_length=240)
    activity_meta: dict[str, Any] = {}
    ttl_minutes: int = Field(default=60, ge=1, le=10080, strict=True)


async def save(
    req: Request,
    name: str,
    key: str,
    defaults: Result,
    values: Result,
    *,
    outbox_event: tuple[str, Result] | None = None,
) -> Result:
    table = metadata.tables[name]
    async with store(req).transaction() as conn:
        insert = pg_insert if conn.dialect.name == "postgresql" else sqlite_insert
        stmt = insert(table).values(id=key, **(defaults | values))
        result = await conn.execute(
            stmt.on_conflict_do_update(
                index_elements=["id"], set_=values | {"updated_at": now()}
            ).returning(table)
        )
        row = dict(result.mappings().one())
        if outbox_event is not None:
            await enqueue_event(conn, outbox_event[0], outbox_event[1])
        return row


async def read(req: Request) -> Result:
    row = await store(req).get("profile_config", "default") or Profile().model_dump()
    return {k: row[k] for k in Profile.model_fields}


@router.get("", response_model=None)
async def profile(req: Request, res: Response) -> Result | Response:
    data = await read(req)
    etag = (
        'W/"'
        + hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()
        + '"'
    )
    res.headers["ETag"] = etag
    res.headers["Cache-Control"] = "public, no-cache"
    if (
        etag in req.headers.get("if-none-match", "").split(", ")
        or req.headers.get("if-none-match") == "*"
    ):
        return Response(status_code=304, headers={"ETag": etag})
    return response(req, data)


@router.patch("")
async def patch(req: Request, body: Profile, writer: Writer) -> Result:
    values = body.model_dump(mode="json", exclude_unset=True)
    if not values:
        raise HTTPException(422, "Supply profile fields")
    row = await save(req, "profile_config", "default", Profile().model_dump(), values)
    return response(req, {k: row[k] for k in Profile.model_fields})


@router.get("/resume")
async def resume(req: Request) -> Result:
    data = await read(req)
    return data["resume_json"] or {
        "basics": {
            "name": data["display_name"],
            "label": data["headline"],
            "summary": data["bio"],
        },
        "skills": [{"name": s} for s in data["skills"]],
    }


async def presence(req: Request) -> Result:
    row = await store(req).get("live_status", "current")
    if not row or (row["expires_at"] and row["expires_at"] <= now()):
        return {
            "state": "offline",
            "message": "",
            "activity_meta": {},
            "expires_at": None,
        }
    return {k: row[k] for k in ("state", "message", "activity_meta", "expires_at")}


@router.get("/status")
async def status(req: Request) -> Result:
    return response(req, await presence(req))


@idempotent(router, "PUT", "/status")
async def update(req: Request, body: Status, writer: Writer) -> Result:
    values = body.model_dump(exclude={"ttl_minutes"})
    values["expires_at"] = now() + timedelta(minutes=body.ttl_minutes)
    await save(
        req,
        "live_status",
        "current",
        {},
        values,
        outbox_event=(
            "profile.status.updated",
            {"state": values["state"], "message": values["message"]},
        ),
    )
    return response(req, values)


@router.get("/badge.svg", response_class=Response)
async def badge(req: Request) -> Response:
    state = (await presence(req))["state"]
    color = "#677384" if state == "offline" else "#047857"
    minutes = int((monotonic() - started) / 60)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="214" height="24" role="img" aria-label="Nexus {state}, up {minutes} minutes"><rect width="214" height="24" rx="6" fill="{color}"/><path fill="#202735" d="M6 0H62V24H6Q0 24 0 18V6Q0 0 6 0"/><g text-anchor="middle" font-family="Verdana,sans-serif" font-size="11" fill="white"><text x="31" y="16">Nexus</text><text x="138" y="16">{state} · up {minutes}m</text></g></svg>'
    return Response(
        svg, media_type="image/svg+xml", headers={"Cache-Control": "public,max-age=15"}
    )
