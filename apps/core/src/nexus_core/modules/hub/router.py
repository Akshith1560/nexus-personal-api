import base64
import re
from typing import Annotated, Any, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator
from sqlalchemy import Table, select
from sqlalchemy.exc import IntegrityError

from ...auth.dependencies import require, store
from ...auth.router import Result, response
from ...middleware.idempotency import idempotent
from ...storage.models import bookmarks, note_revisions, notes
from ..events import enqueue
from .enrich import enrich

router = APIRouter(prefix="/v1/hub", tags=["Personal Hub"])
Reader = Annotated[str, Depends(require("hub:read"))]
Writer = Annotated[str, Depends(require("hub:write"))]
Tag = Annotated[str, Field(min_length=1, max_length=60)]
Title = Annotated[str, Field(min_length=1, max_length=300)]
Tags = Annotated[list[Tag], Field(max_length=40)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class BookmarkPatch(Strict):
    url: HttpUrl | None = None
    title: Title | None = None
    description: str | None = Field(None, max_length=4000)
    tags: Tags | None = None
    is_favorite: bool | None = None
    is_read: bool | None = None

    @field_validator("url")
    @classmethod
    def no_credentials(cls, value: HttpUrl | None) -> HttpUrl | None:
        if value and (value.username or value.password):
            raise ValueError("Remove embedded credentials")
        return value


class Bookmark(BookmarkPatch):
    url: HttpUrl
    description: str = Field("", max_length=4000)
    tags: Tags = []
    is_favorite: bool = False
    is_read: bool = False


class NotePatch(Strict):
    title: Title | None = None
    content_md: str | None = Field(None, max_length=100000)
    tags: Tags | None = None
    is_pinned: bool | None = None


class Note(NotePatch):
    title: Title
    content_md: str = Field("", max_length=100000)
    tags: Tags = []
    is_pinned: bool = False
    slug: str | None = Field(None, pattern="^[a-z0-9]+(-[a-z0-9]+)*$", max_length=120)


def changes(body: Strict) -> Result:
    values = body.model_dump(mode="json", exclude_unset=True)
    if not values or None in values.values():
        raise HTTPException(422, "Supply non-null fields")
    return values


def found(row: Any) -> Result:
    if row is None:
        raise HTTPException(404, "Record not found")
    return dict(row)


class Filters(BaseModel):
    limit: int = Field(20, ge=1, le=100)
    cursor: str | None = Field(None, max_length=128)
    q: str = Field("", max_length=300)
    tag: str | None = None
    sort: Literal["created_at", "-created_at"] = "-created_at"
    include_deleted: bool = False


class BookmarkFilters(Filters):
    is_read: bool | None = None
    is_favorite: bool | None = None


class NoteFilters(Filters):
    is_pinned: bool | None = None


async def listing(
    req: Request, table: Table, filters: Filters, stmt: Any = None
) -> Result:
    if stmt is None:
        stmt = select(table)
    if not filters.include_deleted:
        stmt = stmt.where(table.c.deleted_at.is_(None))
    if filters.q:
        stmt = stmt.where(
            (
                table.c.name
                if table.name == "habits"
                else table.c.merchant
                if table.name == "expenses"
                else table.c.title
            ).icontains(filters.q, autoescape=True)
        )
    for name in ("is_read", "is_favorite", "is_pinned"):
        flag = getattr(filters, name, None)
        if flag is not None:
            stmt = stmt.where(table.c[name].is_(flag))
    desc = filters.sort.startswith("-")
    rows = []
    async with store(req).transaction() as conn:
        if filters.cursor:
            try:
                marker = base64.b64decode(
                    filters.cursor, altchars=b"-_", validate=True
                ).decode("ascii")
            except ValueError as exc:
                raise HTTPException(422, "Invalid cursor") from exc
            stamp = await conn.scalar(
                select(table.c.created_at).where(table.c.id == marker)
            )
            if stamp is None:
                raise HTTPException(422, "Invalid cursor")
            later = table.c.created_at < stamp if desc else table.c.created_at > stamp
            stmt = stmt.where(
                later | ((table.c.created_at == stamp) & (table.c.id > marker))
            )
        stmt = stmt.order_by(
            table.c.created_at.desc() if desc else table.c.created_at, table.c.id
        )
        if filters.tag is None:
            stmt = stmt.limit(filters.limit + 1)
        async with conn.stream(stmt) as stream:
            async for row in stream.mappings():
                if filters.tag is None or filters.tag in row["tags"]:
                    rows.append(dict(row))
                if len(rows) > filters.limit:
                    break
    more = len(rows) > filters.limit
    data = rows[: filters.limit]
    result = response(req, data)
    result["meta"]["pagination"] = {
        "limit": filters.limit,
        "has_more": more,
        "next_cursor": base64.urlsafe_b64encode(data[-1]["id"].encode()).decode()
        if more
        else None,
    }
    return result


@router.get("/bookmarks")
async def list_bookmarks(
    req: Request, reader: Reader, filters: Annotated[BookmarkFilters, Query()]
) -> Result:
    return await listing(req, bookmarks, filters)


@idempotent(router, "POST", "/bookmarks", status_code=201)
async def add_bookmark(
    req: Request, writer: Writer, body: Bookmark, auto_enrich: bool = False
) -> Result:
    values = body.model_dump(mode="json")
    if auto_enrich:
        meta = await enrich(body.url)
        values["title"] = values["title"] or meta.title.strip()
        values["description"] = values["description"] or meta.description
    values["title"] = values["title"] or body.url.host
    async with store(req).transaction() as conn:
        row = (
            (
                await conn.execute(
                    bookmarks.insert().values(**values).returning(bookmarks)
                )
            )
            .mappings()
            .one()
        )
        await enqueue(conn, "hub.bookmark.created", row.id)
        return response(req, dict(row))


@router.get("/bookmarks/{ident}")
async def get_bookmark(req: Request, ident: str, reader: Reader) -> Result:
    return response(req, found(await store(req).get("bookmarks", ident)))


@router.patch("/bookmarks/{ident}")
async def edit_bookmark(
    req: Request, ident: str, writer: Writer, body: BookmarkPatch
) -> Result:
    return response(
        req, found(await store(req).update("bookmarks", ident, changes(body)))
    )


@router.delete("/bookmarks/{ident}")
async def delete_bookmark(req: Request, ident: str, writer: Writer) -> Result:
    if not await store(req).delete("bookmarks", ident):
        raise HTTPException(404, "Bookmark not found")
    return response(req, {"deleted": True})


@idempotent(router, "POST", "/bookmarks/{ident}/restore")
async def restore(req: Request, ident: str, writer: Writer) -> Result:
    async with store(req).transaction() as conn:
        row = (
            (
                await conn.execute(
                    bookmarks.update()
                    .where(bookmarks.c.id == ident, bookmarks.c.deleted_at.is_not(None))
                    .values(deleted_at=None)
                    .returning(bookmarks)
                )
            )
            .mappings()
            .first()
        )
        return response(req, found(row))


@router.get("/notes")
async def list_notes(
    req: Request, reader: Reader, filters: Annotated[NoteFilters, Query()]
) -> Result:
    return await listing(req, notes, filters)


@idempotent(router, "POST", "/notes", status_code=201)
async def add_note(req: Request, writer: Writer, body: Note) -> Result:
    values = body.model_dump()
    stem = re.sub("[^a-z0-9]+", "-", body.title.lower())[:100].strip("-") or "note"
    values["slug"] = body.slug or f"{stem}-{uuid4().hex[:12]}"
    try:
        return response(req, await store(req).create("notes", values | {"version": 1}))
    except IntegrityError as exc:
        raise HTTPException(409, "Slug already in use") from exc


@router.get("/notes/{ident}")
async def get_note(req: Request, ident: str, reader: Reader) -> Result:
    return response(req, found(await store(req).get("notes", ident)))


@router.patch("/notes/{ident}")
async def edit_note(
    req: Request, ident: str, writer: Writer, body: NotePatch
) -> Result:
    values = changes(body)
    async with store(req).transaction() as conn:
        current = found(
            (
                await conn.execute(
                    select(notes)
                    .where(notes.c.id == ident, notes.c.deleted_at.is_(None))
                    .with_for_update()
                )
            )
            .mappings()
            .first()
        )
        result = (
            (
                await conn.execute(
                    notes.update()
                    .where(
                        notes.c.id == ident,
                        notes.c.version == current["version"],
                        notes.c.deleted_at.is_(None),
                    )
                    .values(**values, version=notes.c.version + 1)
                    .returning(notes)
                )
            )
            .mappings()
            .first()
        )
        if result is None:
            raise HTTPException(409, "Concurrent edit")
        await conn.execute(
            note_revisions.insert().values(
                note_id=ident,
                version=current["version"],
                content_md=current["content_md"],
            )
        )
        return response(req, dict(result))


@router.get("/notes/{ident}/revisions")
async def revisions(req: Request, ident: str, reader: Reader) -> Result:
    async with store(req).transaction() as conn:
        found(
            (
                await conn.execute(
                    select(notes.c.id).where(
                        notes.c.id == ident, notes.c.deleted_at.is_(None)
                    )
                )
            )
            .mappings()
            .first()
        )
        rows = await conn.execute(
            select(note_revisions)
            .where(note_revisions.c.note_id == ident)
            .order_by(note_revisions.c.version.desc())
        )
        return response(req, [dict(r) for r in rows.mappings()])


@router.delete("/notes/{ident}")
async def delete_note(req: Request, ident: str, writer: Writer) -> Result:
    if not await store(req).delete("notes", ident):
        raise HTTPException(404, "Note not found")
    return response(req, {"deleted": True})
