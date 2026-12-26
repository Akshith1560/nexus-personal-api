import asyncio
import json
import re
from collections.abc import AsyncIterator
from time import monotonic
from typing import Annotated, Self

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from pydantic import Field, model_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ...auth.dependencies import require, store
from ...auth.router import Result, response
from ...middleware.idempotency import idempotent
from ...storage.models import prompt_templates as prompts
from ..hub.router import Filters, Strict, changes, found, listing
from .providers import example, matches, tokens

router = APIRouter(prefix="/v1/ai", tags=["AI"])
Admin = Annotated[str, Depends(require("ai:admin"))]
Exec = Annotated[str, Depends(require("ai:exec"))]
Slug = Annotated[str, Field(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$", max_length=100)]
Text = Annotated[str, Field(min_length=1, max_length=16000)]
slot = re.compile(r"\{\{([a-zA-Z_][a-zA-Z0-9_]{0,63})\}\}")


class EditPrompt(Strict):
    name: Text | None = None
    user_template: Text | None = None
    system_prompt: str | None = Field(None, max_length=4000)
    description: str | None = Field(None, max_length=1000)
    temperature: float | None = Field(None, ge=0, le=1)


class Prompt(EditPrompt):
    slug: Slug
    name: Text
    user_template: Text
    system_prompt: str = Field("", max_length=4000)
    description: str = Field("", max_length=1000)
    temperature: float = Field(0.5, ge=0, le=1)

    def fields(self) -> Result:
        text = self.user_template + "\n" + self.system_prompt
        rest = slot.sub("", text)
        if "{{" in rest or "}}" in rest:
            raise HTTPException(422, "Malformed template variable")
        return self.model_dump() | {
            "variables": sorted(set(slot.findall(text))),
            "default_model": "configured",
        }


class Completion(Strict):
    prompt: Text | None = None
    template_slug: Slug | None = None
    variables: dict[str, Annotated[str, Field(max_length=4000)]] = Field(
        default_factory=dict, max_length=64
    )
    json_schema: Result | None = None

    @model_validator(mode="after")
    def valid(self) -> Self:
        if bool(self.prompt) == bool(self.template_slug) or (
            self.prompt and self.variables
        ):
            raise ValueError("Choose prompt or template")
        if self.json_schema is not None:
            try:
                if len(json.dumps(self.json_schema)) > 4096:
                    raise ValueError("Schema too large")
                example(self.json_schema, "")
            except (TypeError, AttributeError, KeyError, ValueError) as exc:
                raise ValueError("Unsupported JSON schema") from exc
        return self


@router.get("/prompts")
async def index(
    req: Request,
    reader: Admin,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    cursor: Annotated[str | None, Query(max_length=128)] = None,
) -> Result:
    return await listing(req, prompts, Filters(limit=limit, cursor=cursor, q=""))


@idempotent(router, "POST", "/prompts", status_code=201)
async def create(req: Request, writer: Admin, body: Prompt) -> Result:
    try:
        return response(
            req,
            await store(req).create("prompt_templates", body.fields() | {"version": 1}),
        )
    except IntegrityError as exc:
        raise HTTPException(409, "Slug in use") from exc


@router.get("/prompts/{ident}")
async def detail(req: Request, ident: str, reader: Admin) -> Result:
    return response(req, found(await store(req).get("prompt_templates", ident)))


@router.patch("/prompts/{ident}")
async def update(req: Request, ident: str, writer: Admin, body: EditPrompt) -> Result:
    current = found(await store(req).get("prompt_templates", ident))
    data = Prompt.model_validate(
        {k: current[k] for k in Prompt.model_fields} | changes(body)
    )
    async with store(req).transaction() as conn:
        row = (
            (
                await conn.execute(
                    prompts.update()
                    .where(
                        prompts.c.id == ident,
                        prompts.c.version == current["version"],
                        prompts.c.deleted_at.is_(None),
                    )
                    .values(**data.fields(), version=current["version"] + 1)
                    .returning(prompts)
                )
            )
            .mappings()
            .first()
        )
        if not row:
            raise HTTPException(409, "Concurrent prompt change")
        return response(req, dict(row))


@router.delete("/prompts/{ident}")
async def remove(req: Request, ident: str, writer: Admin) -> Result:
    if not await store(req).delete("prompt_templates", ident):
        raise HTTPException(404, "Prompt not found")
    return response(req, {"deleted": True})


async def render(req: Request, body: Completion) -> tuple[str, str, float]:
    if body.prompt:
        return "", body.prompt, 0.5
    async with store(req).transaction() as conn:
        row = found(
            (
                await conn.execute(
                    select(prompts).where(
                        prompts.c.slug == body.template_slug,
                        prompts.c.deleted_at.is_(None),
                    )
                )
            )
            .mappings()
            .first()
        )
    if set(body.variables) != set(row["variables"]):
        raise HTTPException(422, "Variables must match the template exactly")

    def fill(text: str) -> str:
        if sum(len(body.variables[k]) for k in slot.findall(text)) + len(text) > 24000:
            raise HTTPException(422, "Rendered prompt too long")
        return slot.sub(lambda m: body.variables[m[1]], text)

    return fill(row["system_prompt"]), fill(row["user_template"]), row["temperature"]


async def generate(
    req: Request, body: Completion, inputs: tuple[str, str, float]
) -> AsyncIterator[str]:
    settings = req.app.state.settings
    started = monotonic()
    size = 0
    status = "cancelled"
    parts = []
    try:
        async for chunk in tokens(settings, *inputs, body.json_schema):
            size += len(chunk)
            if size > 65536:
                raise ValueError("Output too large")
            if body.json_schema is not None:
                parts.append(chunk)
            else:
                yield chunk
        if not size:
            raise ValueError("Empty provider response")
        if body.json_schema is not None:
            text = "".join(parts)
            if not matches(json.loads(text), body.json_schema):
                raise ValueError("Invalid output")
            yield text
        status = "ok"
    except (
        httpx.HTTPError,
        TimeoutError,
        KeyError,
        ValueError,
        TypeError,
        AttributeError,
        RecursionError,
    ) as exc:
        status = "error"
        raise HTTPException(502, "Provider failed or returned invalid output") from exc
    finally:
        await asyncio.shield(
            store(req).create(
                "ai_runs",
                {
                    "provider": settings.ai_provider,
                    "model": settings.ai_model or "mock",
                    "template_slug": body.template_slug,
                    "input_tokens": (len(inputs[0]) + len(inputs[1]) + 3) // 4,
                    "output_tokens": (size + 3) // 4,
                    "latency_ms": int((monotonic() - started) * 1000),
                    "status": status,
                },
            )
        )


@idempotent(router, "POST", "/complete")
async def complete(req: Request, writer: Exec, body: Completion) -> Result:
    inputs = await render(req, body)
    text = "".join([part async for part in generate(req, body, inputs)])
    return response(
        req,
        {
            "output": json.loads(text) if body.json_schema is not None else text,
            "provider": req.app.state.settings.ai_provider,
        },
    )


@router.post(
    "/stream",
    response_class=StreamingResponse,
    responses={200: {"content": {"text/event-stream": {"schema": {"type": "string"}}}}},
    openapi_extra={"x-idempotent": False},
)
async def stream(req: Request, body: Completion, writer: Exec) -> StreamingResponse:
    inputs = await render(req, body)

    async def events() -> AsyncIterator[str]:
        try:
            async for chunk in generate(req, body, inputs):
                yield "event: token\ndata: " + json.dumps({"text": chunk}) + "\n\n"
            yield "event: done\ndata: {}\n\n"
        except HTTPException:
            yield 'event: error\ndata: {"detail":"Generation failed"}\n\n'

    return StreamingResponse(
        events(), media_type="text/event-stream", headers={"X-Accel-Buffering": "no"}
    )
