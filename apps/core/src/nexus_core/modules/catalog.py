import base64
from collections import Counter
from typing import Annotated, Literal, Self

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    HttpUrl,
    ValidationError,
    model_validator,
)
from sqlalchemy import select

from ..auth.dependencies import require, store
from ..auth.router import Result, response
from ..middleware.idempotency import idempotent
from ..storage.models import catalog_items as items
from ..storage.models import now, webhook_deliveries, webhooks

router = APIRouter(prefix="/v1/catalog", tags=["Catalog"])
Writer = Annotated[str, Depends(require("catalog:write"))]
type Domain = Literal["games", "anime", "movies", "books", "music", "custom"]
type State = Literal["planned", "active", "completed", "paused", "dropped"]


class Changes(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str | None = Field(None, min_length=1, max_length=300)
    domain: Domain | None = None
    status: State | None = None
    rating: int | None = Field(None, ge=1, le=10, strict=True)
    progress_current: int | None = Field(None, ge=0, strict=True)
    progress_total: int | None = Field(None, ge=0, strict=True)
    external_id: str | None = None
    cover_url: HttpUrl | None = None
    tags: list[str] | None = None
    review_md: str | None = None
    is_public: bool | None = Field(None, strict=True)


class Item(Changes):
    title: str = Field(min_length=1, max_length=300)
    domain: Domain
    status: State = "planned"
    progress_current: int = Field(0, ge=0, strict=True)
    tags: list[str] = []
    review_md: str = ""
    is_public: bool = Field(True, strict=True)

    @model_validator(mode="after")
    def valid(self) -> Self:
        if (
            self.progress_total is not None
            and self.progress_current > self.progress_total
        ):
            raise ValueError("Progress exceeds total")
        return self


async def private(req: Request) -> bool:
    if "authorization" in req.headers or "x-api-key" in req.headers:
        await require("catalog:write")(req)
        return True
    return False


@router.get("")
async def listing(
    req: Request,
    domain: Domain | None = None,
    status: State | None = None,
    min_rating: Annotated[int, Query(ge=1, le=10)] = 1,
    tag: str | None = None,
    q: str = "",
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    cursor: str | None = None,
    include_deleted: bool = False,
    sort: Literal["created_at", "-created_at"] = "-created_at",
) -> Result:
    writer = await private(req)
    stmt = select(items)
    if not writer:
        stmt = stmt.where(items.c.is_public.is_(True))
    if not (writer and include_deleted):
        stmt = stmt.where(items.c.deleted_at.is_(None))
    if domain:
        stmt = stmt.where(items.c.domain == domain)
    if status:
        stmt = stmt.where(items.c.status == status)
    if "min_rating" in req.query_params:
        stmt = stmt.where(items.c.rating >= min_rating)
    if q:
        stmt = stmt.where(items.c.title.icontains(q, autoescape=True))
    async with store(req).transaction() as conn:
        rows = await conn.execute(
            stmt.order_by(
                items.c.created_at.desc()
                if sort.startswith("-")
                else items.c.created_at,
                items.c.id,
            )
        )
        data = [dict(r) for r in rows.mappings() if tag is None or tag in r["tags"]]
    if cursor:
        try:
            marker = base64.b64decode(cursor, altchars=b"-_", validate=True).decode(
                "ascii"
            )
            data = data[[r["id"] for r in data].index(marker) + 1 :]
        except ValueError as exc:
            raise HTTPException(422, "Invalid cursor") from exc
    result = response(req, data[:limit])
    more = len(data) > limit
    result["meta"]["pagination"] = {
        "limit": limit,
        "has_more": more,
        "next_cursor": base64.urlsafe_b64encode(data[limit - 1]["id"].encode()).decode()
        if more
        else None,
    }
    return result


@router.get("/stats")
async def stats(req: Request) -> Result:
    async with store(req).transaction() as conn:
        rows = (
            (
                await conn.execute(
                    select(
                        items.c.id,
                        items.c.title,
                        items.c.domain,
                        items.c.status,
                        items.c.rating,
                    ).where(items.c.deleted_at.is_(None), items.c.is_public.is_(True))
                )
            )
            .mappings()
            .all()
        )
    rated = sorted([dict(r) for r in rows if r.rating], key=lambda r: -r["rating"])
    return response(
        req,
        {
            "total": len(rows),
            "by_domain": Counter(r.domain for r in rows),
            "by_status": Counter(r.status for r in rows),
            "average_rating": sum(r["rating"] for r in rated) / len(rated)
            if rated
            else None,
            "top_rated": rated[:5],
        },
    )


@router.get("/{ident}")
async def detail(req: Request, ident: str) -> Result:
    writer = await private(req)
    row = await store(req).get("catalog_items", ident)
    if not row or not (row["is_public"] or writer):
        raise HTTPException(404, "Item not found")
    return response(req, row)


@idempotent(router, "POST", "", status_code=201)
async def create(req: Request, body: Item, writer: Writer) -> Result:
    return response(
        req, await store(req).create("catalog_items", body.model_dump(mode="json"))
    )


@router.patch("/{ident}")
async def patch(req: Request, ident: str, body: Changes, writer: Writer) -> Result:
    async with store(req).transaction() as conn:
        row = (
            (
                await conn.execute(
                    select(items)
                    .where(items.c.id == ident, items.c.deleted_at.is_(None))
                    .with_for_update()
                )
            )
            .mappings()
            .first()
        )
        if not row:
            raise HTTPException(404, "Item not found")
        try:
            values = Item.model_validate(
                {k: row[k] for k in Item.model_fields}
                | body.model_dump(exclude_unset=True)
            ).model_dump(mode="json")
        except ValidationError as exc:
            raise HTTPException(422, "Invalid catalog update") from exc
        updated = (
            (
                await conn.execute(
                    items.update()
                    .where(items.c.id == ident)
                    .values(**values)
                    .returning(items)
                )
            )
            .mappings()
            .one()
        )
        if row["status"] != "completed" and values["status"] == "completed":
            event = "catalog.item.completed"
            for hook in (
                await conn.execute(
                    select(webhooks).where(
                        webhooks.c.is_active.is_(True), webhooks.c.deleted_at.is_(None)
                    )
                )
            ).mappings():
                if event in hook.events:
                    await conn.execute(
                        webhook_deliveries.insert().values(
                            webhook_id=hook.id,
                            event_type=event,
                            payload={"id": ident},
                            attempts=0,
                            next_retry_at=now(),
                        )
                    )
        return response(req, dict(updated))


@router.delete("/{ident}")
async def remove(req: Request, ident: str, writer: Writer) -> Result:
    if not await store(req).delete("catalog_items", ident):
        raise HTTPException(404, "Item not found")
    return response(req, {"deleted": True})
