"""Portable personal data only. Auth, delivery and audit tables stay private."""

import csv
import io
import json
from datetime import UTC, date, datetime
from typing import Annotated, Literal, Self

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.encoders import jsonable_encoder
from pydantic import Field, field_validator, model_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ...auth.dependencies import store
from ...auth.router import Result, response
from ...middleware.idempotency import idempotent
from ...storage.models import (
    bookmarks,
    expenses,
    habit_logs,
    habits,
    note_revisions,
    notes,
    now,
)
from .expenses import Expense, Timestamp
from .habits import Checkin, Habit
from .router import Bookmark, Note, Reader, Strict, Title, Writer

router = APIRouter(prefix="/v1/hub", tags=["Personal Hub"])
tables = (bookmarks, notes, habits, expenses, note_revisions, habit_logs)
Identifier = Annotated[
    str, Field(pattern=r"^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$")
]


class Record(Strict):
    id: Identifier
    created_at: Timestamp
    updated_at: Timestamp

    @field_validator("created_at", "updated_at")
    @classmethod
    def utc_stamp(cls, value: datetime) -> datetime:
        return value.astimezone(UTC)


class SavedBookmark(Record, Bookmark):
    title: Title


class SavedNote(Record, Note):
    slug: str = Field(pattern="^[a-z0-9]+(-[a-z0-9]+)*$", max_length=120)
    version: int = Field(ge=1, le=2147483647)


class SavedRevision(Record):
    note_id: Identifier
    version: int = Field(ge=1, le=2147483647)
    content_md: str = Field(max_length=100000)


class SavedHabit(Record, Habit):
    """Typed portable record with identity and timestamps."""


class SavedLog(Record, Checkin):
    habit_id: Identifier
    logged_date: date = Field(strict=False)


class SavedExpense(Record, Expense):
    """Typed portable record with identity and timestamps."""


class Bundle(Strict):
    version: Literal[1]
    bookmarks: list[SavedBookmark]
    notes: list[SavedNote]
    habits: list[SavedHabit]
    expenses: list[SavedExpense]
    note_revisions: list[SavedRevision]
    habit_logs: list[SavedLog]

    @model_validator(mode="after")
    def links(self) -> Self:
        parents = {item.id: item.version for item in self.notes}
        seen = set()
        for revision in self.note_revisions:
            pair = (revision.note_id, revision.version)
            if revision.version >= parents.get(revision.note_id, 0) or pair in seen:
                raise ValueError("Invalid revision")
            seen.add(pair)
        ids = {item.id for item in self.habits}
        if any(
            log.habit_id not in ids or log.logged_date > now().date()
            for log in self.habit_logs
        ):
            raise ValueError("Invalid check-in")
        return self


@router.get(
    "/export",
    response_model=None,
    responses={
        200: {
            "content": {
                "text/csv": {"schema": {"type": "string"}},
                "application/json": {
                    "schema": {"$ref": "#/components/schemas/Envelope"}
                },
            }
        }
    },
)
async def export(
    req: Request, reader: Reader, format: Literal["json", "csv"] = "json"
) -> Result | Response:
    bundle: Result = {"version": 1}
    async with store(req).transaction() as conn:
        if conn.dialect.name == "postgresql":
            await conn.exec_driver_sql(
                "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ"
            )
        else:
            await conn.exec_driver_sql("BEGIN")
        for table in tables:
            stmt = (
                select(table).where(table.c.deleted_at.is_(None)).order_by(table.c.id)
            )
            if table is note_revisions:
                stmt = stmt.where(
                    note_revisions.c.note_id.in_(
                        select(notes.c.id).where(notes.c.deleted_at.is_(None))
                    )
                )
            if table is habit_logs:
                stmt = stmt.where(
                    habit_logs.c.habit_id.in_(
                        select(habits.c.id).where(habits.c.deleted_at.is_(None))
                    )
                )
            records = []
            for row in (await conn.execute(stmt)).mappings():
                records.append(
                    {
                        str(k): v.replace(tzinfo=UTC)
                        if isinstance(v, datetime) and v.tzinfo is None
                        else v
                        for k, v in row.items()
                        if k not in {"deleted_at", "favicon_url"}
                    }
                )
            bundle[table.name] = records
    if format == "json":
        return response(req, bundle)
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["collection", "record_json"])
    for table in tables:
        for record in bundle[table.name]:
            writer.writerow(
                [table.name, json.dumps(jsonable_encoder(record), ensure_ascii=False)]
            )
    return Response(
        out.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=nexus-hub.csv"},
    )


@idempotent(router, "POST", "/import")
async def import_bundle(req: Request, writer: Writer, body: Bundle) -> Result:
    counts = {}
    try:
        async with store(req).transaction() as conn:
            for table in tables:
                rows = getattr(body, table.name)
                counts[table.name] = len(rows)
                if rows:
                    values = [row.model_dump() for row in rows]
                    if table is bookmarks:
                        for entry in values:
                            entry["url"] = str(entry["url"])
                    await conn.execute(table.insert(), values)
    except IntegrityError as exc:
        raise HTTPException(409, "Record conflict. No changes were imported.") from exc
    return response(req, counts)
