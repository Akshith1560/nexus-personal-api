from calendar import monthrange
from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request
from iso4217 import Currency
from pydantic import AwareDatetime, Field, field_validator
from sqlalchemy import func, select

from ...auth.dependencies import store
from ...auth.router import Result, response
from ...middleware.idempotency import idempotent
from ...storage.models import expenses, now
from .router import (
    Filters,
    Reader,
    Strict,
    Tags,
    Title,
    Writer,
    changes,
    found,
    listing,
)

router = APIRouter(prefix="/v1/hub/expenses", tags=["Personal Hub"])
Amount = Annotated[int, Field(gt=0, le=2147483647)]
Timestamp = Annotated[AwareDatetime, Field(strict=False)]
Month = Annotated[str, Field(pattern=r"^[1-9][0-9]{3}-(0[1-9]|1[0-2])$")]


class EditExpense(Strict):
    amount_minor: Amount | None = None
    currency: str | None = None
    category: Title | None = None
    merchant: str | None = Field(None, max_length=300)
    note: str | None = Field(None, max_length=4000)
    spent_at: Timestamp | None = None
    tags: Tags | None = None

    @field_validator("currency")
    @classmethod
    def currency_code(cls, value: str | None) -> str | None:
        if value is not None and (
            value not in Currency.__members__ or Currency(value).exponent is None
        ):
            raise ValueError("Expected a supported ISO 4217 currency")
        return value

    @field_validator("spent_at")
    @classmethod
    def utc(cls, value: datetime | None) -> datetime | None:
        return value.astimezone(UTC) if value else None


class Expense(EditExpense):
    amount_minor: Amount
    currency: str
    category: Title
    merchant: str = Field("", max_length=300)
    note: str = Field("", max_length=4000)
    spent_at: Timestamp = Field(default_factory=now)
    tags: Tags = Field(default_factory=list)


class ExpenseFilters(Filters):
    category: str | None = None
    currency: str | None = None
    month: Month | None = None


def bounds(month: str) -> tuple[datetime, datetime]:
    start = datetime.strptime(month, "%Y-%m").replace(tzinfo=UTC)
    if start.year == 9999 and start.month == 12:
        raise HTTPException(422, "Month out of range")
    return start, start.replace(
        year=start.year + (start.month == 12), month=start.month % 12 + 1
    )


@router.get("")
async def list_expenses(
    req: Request, reader: Reader, filters: Annotated[ExpenseFilters, Query()]
) -> Result:
    stmt = select(expenses)
    if filters.category:
        stmt = stmt.where(expenses.c.category == filters.category)
    if filters.currency:
        stmt = stmt.where(expenses.c.currency == filters.currency)
    if filters.month:
        start, end = bounds(filters.month)
        stmt = stmt.where(expenses.c.spent_at >= start, expenses.c.spent_at < end)
    return await listing(req, expenses, filters, stmt)


@idempotent(router, "POST", "", status_code=201)
async def create(req: Request, writer: Writer, body: Expense) -> Result:
    return response(req, await store(req).create("expenses", body.model_dump()))


@router.patch("/{ident}")
async def patch(req: Request, writer: Writer, ident: str, body: EditExpense) -> Result:
    changes(body)
    return response(
        req,
        found(
            await store(req).update(
                "expenses", ident, body.model_dump(exclude_unset=True)
            )
        ),
    )


@router.delete("/{ident}")
async def remove(req: Request, writer: Writer, ident: str) -> Result:
    if not await store(req).delete("expenses", ident):
        raise HTTPException(404, "Expense not found")
    return response(req, {"deleted": True})


@router.get("/summary")
async def summary(req: Request, reader: Reader, month: Month) -> Result:
    start, end = bounds(month)
    prev = start.replace(
        year=start.year - (start.month == 1), month=(start.month - 2) % 12 + 1
    )
    days = monthrange(start.year, start.month)[1]
    c = expenses.c
    current = c.spent_at >= start
    query = (
        select(c.currency, c.category, current, func.sum(c.amount_minor))
        .where(c.deleted_at.is_(None), c.spent_at >= prev, c.spent_at < end)
        .group_by(c.currency, c.category, current)
    )
    totals: dict[str, Result] = {}
    async with store(req).transaction() as conn:
        for code, category, is_current, amount in await conn.execute(query):
            row = totals.setdefault(
                code, {"total_minor": 0, "previous_minor": 0, "categories": {}}
            )
            if is_current:
                row["categories"][category] = amount
                row["total_minor"] += amount
            else:
                row["previous_minor"] += amount
    for code, row in totals.items():
        exponent = Currency(code).exponent or 0
        total = row["total_minor"]
        row["formatted"] = f"{code} {Decimal(total).scaleb(-exponent):,.{exponent}f}"
        row["daily_average_minor"] = str(
            (Decimal(total) / days).quantize(Decimal("0.01"))
        )
        row["delta_minor"] = total - row["previous_minor"]
    return response(req, {"month": month, "currencies": totals})
