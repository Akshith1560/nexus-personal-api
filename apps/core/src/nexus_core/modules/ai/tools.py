from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import select

from ...auth.dependencies import store
from ...auth.router import Result, response
from ...middleware.idempotency import idempotent
from ...storage.models import catalog_items
from .. import profile
from ..hub import expenses, habits
from ..hub.router import BookmarkFilters, Strict, list_bookmarks
from .prompts import Executor as Exec

router = APIRouter(prefix="/v1/ai/tools", tags=["Tools"])


class Search(Strict):
    q: str = Field(default="", max_length=300)
    limit: int = Field(default=20, ge=1, le=100)


class Check(habits.Checkin):
    habit_id: str = Field(pattern=r"^[a-f0-9-]{36}$")


class Invocation(Strict):
    name: Literal[
        "search_bookmarks",
        "log_expense",
        "check_in_habit",
        "update_status",
        "query_catalog",
    ]
    arguments: Result


registry: dict[str, tuple[type[BaseModel], str, str]] = {
    "search_bookmarks": (Search, "hub:read", "Search private bookmarks by title"),
    "log_expense": (
        expenses.Expense,
        "hub:write",
        "Record an expense in currency minor units",
    ),
    "check_in_habit": (Check, "hub:write", "Set a habit's daily count"),
    "update_status": (
        profile.Status,
        "profile:write",
        "Update public presence with a TTL",
    ),
    "query_catalog": (Search, "", "Search public catalog titles"),
}


@router.get("")
async def manifest(req: Request, reader: Exec) -> Result:
    tools = []
    for name, (model, scope, description) in registry.items():
        schema = model.model_json_schema()
        tools.append(
            {
                "name": name,
                "inputSchema": schema,
                "description": description,
                "scope": scope or None,
                "openai": {
                    "type": "function",
                    "function": {
                        "name": name,
                        "description": description,
                        "parameters": schema,
                    },
                },
            }
        )
    return response(req, tools)


async def authorize_tool(req: Request, body: Invocation, actor: Exec) -> str:
    scope = registry[body.name][1]
    if scope and scope not in req.state.scopes and "admin:*" not in req.state.scopes:
        raise HTTPException(403, "Tool requires " + scope)
    return actor


@idempotent(router, "POST", "/invoke")
async def invoke(
    req: Request, body: Invocation, writer: Annotated[str, Depends(authorize_tool)]
) -> Result:
    req.state.action = "tool." + body.name
    args = body.arguments
    try:
        if body.name == "update_status":
            return await profile.update(
                req, profile.Status.model_validate(args), writer
            )
        if body.name == "log_expense":
            return await expenses.create(
                req, writer, expenses.Expense.model_validate(args)
            )
        if body.name == "check_in_habit":
            check = Check.model_validate(args)
            return await habits.checkin(
                req,
                writer,
                check.habit_id,
                habits.Checkin.model_validate(check.model_dump(exclude={"habit_id"})),
            )
        search = Search.model_validate(args)
        if body.name == "search_bookmarks":
            return await list_bookmarks(
                req,
                writer,
                BookmarkFilters(q=search.q, limit=search.limit, cursor=None),
            )
        c = catalog_items.c
        async with store(req).transaction() as conn:
            rows = await conn.execute(
                select(c.id, c.title, c.domain, c.status)
                .where(
                    c.is_public.is_(True),
                    c.deleted_at.is_(None),
                    c.title.icontains(search.q, autoescape=True),
                )
                .order_by(c.id)
                .limit(search.limit)
            )
            return response(req, [dict(r) for r in rows.mappings()])
    except ValidationError as exc:
        raise HTTPException(422, "Invalid tool arguments") from exc
