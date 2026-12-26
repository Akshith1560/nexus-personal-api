from collections import Counter
from datetime import date, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from ...auth.dependencies import store
from ...auth.router import Result, response
from ...middleware.idempotency import idempotent
from ...storage.models import habit_logs, habits, now
from ..events import enqueue
from .router import Reader, Strict, Title, Writer, changes, found

router = APIRouter(prefix="/v1/hub/habits", tags=["Personal Hub"])
type Cadence = Literal["daily", "weekly"]
Count = Annotated[int, Field(ge=1, le=1000000)]
Color = Annotated[str, Field(pattern="^#[0-9A-Fa-f]{6}$")]


class HabitEdit(Strict):
    name: Title | None = None
    description: str | None = Field(None, max_length=4000)
    cadence: Cadence | None = None
    target_per_period: Count | None = None
    color: Color | None = None
    is_archived: bool | None = None


class Habit(HabitEdit):
    name: Title
    description: str = Field("", max_length=4000)
    cadence: Cadence = "daily"
    target_per_period: Count = 1
    color: Color = "#6495FF"
    is_archived: bool = False


class Checkin(Strict):
    logged_date: date = Field(default_factory=lambda: now().date(), strict=False)
    count: int = Field(1, ge=0, le=1000000)
    note: str = Field("", max_length=1000)


def calculate(
    today: date, created: date, cadence: Cadence, target: int, counts: dict[date, int]
) -> Result:
    step = timedelta(days=7 if cadence == "weekly" else 1)

    def period(day: date) -> date:
        return day - timedelta(days=day.weekday()) if cadence == "weekly" else day

    totals: Counter[date] = Counter()
    for day, value in counts.items():
        if day <= today:
            totals[period(day)] += value
    complete = sorted(day for day, value in totals.items() if value >= target)
    current = longest = 0
    previous = None
    for day in complete:
        current = current + 1 if previous and day - previous == step else 1
        previous = day
        longest = max(longest, current)
    end = period(today)
    if not previous or end - previous > step:
        current = 0
    start = period(max(today - timedelta(days=29), min([created, today, *counts])))
    periods = (end - start) // step + 1
    rate = sum(day >= start for day in complete) / periods
    heatmap = []
    for offset in range(89, -1, -1):
        day = today - timedelta(days=offset)
        heatmap.append({"date": day, "count": counts.get(day, 0)})
    return {
        "current_streak": current,
        "longest_streak": longest,
        "completion_rate_30d": round(rate, 4),
        "period_count": totals[end],
        "heatmap": heatmap,
    }


@router.get("")
async def list_habits(
    req: Request,
    reader: Reader,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    cursor: Annotated[str | None, Query(max_length=128)] = None,
    q: Annotated[str, Query(max_length=300)] = "",
    include_deleted: bool = False,
    sort: Literal["-created_at", "created_at"] = "-created_at",
) -> Result:
    from .router import Filters, listing

    return await listing(
        req,
        habits,
        Filters(
            limit=limit, cursor=cursor, q=q, include_deleted=include_deleted, sort=sort
        ),
    )


@idempotent(router, "POST", "", status_code=201)
async def create(req: Request, writer: Writer, body: Habit) -> Result:
    return response(req, await store(req).create("habits", body.model_dump()))


@router.patch("/{ident}")
async def edit(req: Request, writer: Writer, ident: str, body: HabitEdit) -> Result:
    return response(req, found(await store(req).update("habits", ident, changes(body))))


@router.delete("/{ident}")
async def delete(req: Request, writer: Writer, ident: str) -> Result:
    if not await store(req).delete("habits", ident):
        raise HTTPException(404, "Habit not found")
    return response(req, {"deleted": True})


@idempotent(router, "POST", "/{ident}/checkin")
async def checkin(req: Request, writer: Writer, ident: str, body: Checkin) -> Result:
    if body.logged_date > now().date():
        raise HTTPException(422, "Future dates are not allowed")
    async with store(req).transaction() as conn:
        habit = found(
            (
                await conn.execute(
                    select(habits)
                    .where(habits.c.id == ident, habits.c.deleted_at.is_(None))
                    .with_for_update()
                )
            )
            .mappings()
            .first()
        )
        if habit["is_archived"]:
            raise HTTPException(409, "Archived habit")
        insert = pg_insert if conn.dialect.name == "postgresql" else sqlite_insert
        stmt = insert(habit_logs).values(habit_id=ident, **body.model_dump())
        stmt = stmt.on_conflict_do_update(
            index_elements=["habit_id", "logged_date"],
            set_={"count": body.count, "note": body.note, "updated_at": now()},
        )
        result = (await conn.execute(stmt.returning(habit_logs))).mappings().one()
        await enqueue(conn, "hub.habit.checked_in", ident)
        return response(req, dict(result))


@router.get("/{ident}/stats")
async def stats(req: Request, reader: Reader, ident: str) -> Result:
    habit = found(await store(req).get("habits", ident))
    async with store(req).transaction() as conn:
        rows = await conn.execute(
            select(habit_logs.c.logged_date, habit_logs.c.count).where(
                habit_logs.c.habit_id == ident, habit_logs.c.deleted_at.is_(None)
            )
        )
        counts = {day: value for day, value in rows}
    return response(
        req,
        calculate(
            now().date(),
            habit["created_at"].date(),
            habit["cadence"],
            habit["target_per_period"],
            counts,
        ),
    )
