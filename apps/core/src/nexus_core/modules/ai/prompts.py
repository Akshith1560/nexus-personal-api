import re
from typing import Annotated, Any
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ...auth.dependencies import require, store
from ...auth.router import Result, response
from ...middleware.idempotency import idempotent
from ...storage.models import now, prompt_templates

router = APIRouter(prefix="/v1/ai/prompts", tags=["AI Prompts"])
Admin = Annotated[str, Depends(require("ai:admin"))]
Executor = Annotated[str, Depends(require("ai:exec"))]

SLUG_RE = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
VAR_RE = re.compile(r"\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}")


def extract_variables(template: str) -> list[str]:
    seen: list[str] = []
    remainder = VAR_RE.sub("", template)
    if "{{" in remainder or "}}" in remainder:
        raise HTTPException(422, "Malformed template variable")
    for match in VAR_RE.findall(template):
        if match not in seen:
            seen.append(match)
    return seen


def render_template(
    user_template: str, declared_vars: list[str], provided: dict[str, str]
) -> str:
    required = set(declared_vars) | set(extract_variables(user_template))
    missing = sorted(required - set(provided.keys()))
    extra = sorted(set(provided.keys()) - required)
    if missing:
        raise HTTPException(
            422, f"Missing required template variables: {', '.join(missing)}"
        )
    if extra:
        raise HTTPException(422, f"Unexpected template variables: {', '.join(extra)}")
    return VAR_RE.sub(lambda m: provided[m.group(1)], user_template)


class PromptCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    slug: str = Field(min_length=2, max_length=80, pattern=SLUG_RE)
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=500)
    system_prompt: str = Field(default="", max_length=4000)
    user_template: str = Field(min_length=1, max_length=8000)
    default_model: str = Field(default="nexus-mock-1", min_length=1, max_length=80)
    temperature: float = Field(default=0.2, ge=0.0, le=2.0)


class PromptUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    system_prompt: str | None = Field(default=None, max_length=4000)
    user_template: str | None = Field(default=None, min_length=1, max_length=8000)
    default_model: str | None = Field(default=None, min_length=1, max_length=80)
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)


def _serialize(row: Any) -> dict[str, Any]:
    return {
        "id": row.id,
        "slug": row.slug,
        "name": row.name,
        "description": row.description,
        "system_prompt": row.system_prompt,
        "user_template": row.user_template,
        "variables": list(row.variables),
        "default_model": row.default_model,
        "temperature": row.temperature,
        "version": row.version,
        "created_at": row.created_at.isoformat(),
        "updated_at": row.updated_at.isoformat(),
    }


@router.get("")
async def list_prompts(req: Request, _actor: Executor) -> Result:
    async with store(req).transaction() as conn:
        rows = (
            await conn.execute(
                select(prompt_templates)
                .where(prompt_templates.c.deleted_at.is_(None))
                .order_by(prompt_templates.c.slug.asc())
            )
        ).all()
    return response(req, {"items": [_serialize(r) for r in rows]})


@idempotent(router, "POST", "", status_code=201)
async def create_prompt(req: Request, body: PromptCreate, writer: Admin) -> Result:
    variables = extract_variables(body.user_template)
    item_id = str(uuid4())
    stamp = now()
    try:
        async with store(req).transaction() as conn:
            await conn.execute(
                prompt_templates.insert().values(
                    id=item_id,
                    slug=body.slug,
                    name=body.name,
                    description=body.description,
                    system_prompt=body.system_prompt,
                    user_template=body.user_template,
                    variables=variables,
                    default_model=body.default_model,
                    temperature=body.temperature,
                    version=1,
                    created_at=stamp,
                    updated_at=stamp,
                )
            )
            row = (
                await conn.execute(
                    select(prompt_templates).where(prompt_templates.c.id == item_id)
                )
            ).one()
    except IntegrityError as exc:
        raise HTTPException(409, "Prompt slug already exists.") from exc
    return response(req, _serialize(row))


@router.get("/{slug}")
async def get_prompt(req: Request, slug: str, _actor: Executor) -> Result:
    async with store(req).transaction() as conn:
        row = (
            await conn.execute(
                select(prompt_templates).where(
                    prompt_templates.c.slug == slug,
                    prompt_templates.c.deleted_at.is_(None),
                )
            )
        ).first()
    if row is None:
        raise HTTPException(404, "Prompt template not found.")
    return response(req, _serialize(row))


@router.patch("/{slug}")
async def update_prompt(
    req: Request, slug: str, body: PromptUpdate, _actor: Admin
) -> Result:
    changes = body.model_dump(exclude_unset=True)
    if not changes or any(value is None for value in changes.values()):
        raise HTTPException(422, "At least one field must be provided.")
    async with store(req).transaction() as conn:
        existing = (
            await conn.execute(
                select(prompt_templates).where(
                    prompt_templates.c.slug == slug,
                    prompt_templates.c.deleted_at.is_(None),
                )
            )
        ).first()
        if existing is None:
            raise HTTPException(404, "Prompt template not found.")
        if "user_template" in changes:
            changes["variables"] = extract_variables(changes["user_template"])
        changes["version"] = existing.version + 1
        changes["updated_at"] = now()
        await conn.execute(
            prompt_templates.update()
            .where(prompt_templates.c.id == existing.id)
            .values(**changes)
        )
        updated = (
            await conn.execute(
                select(prompt_templates).where(prompt_templates.c.id == existing.id)
            )
        ).one()
    return response(req, _serialize(updated))


@router.delete("/{slug}", status_code=204)
async def delete_prompt(req: Request, slug: str, _actor: Admin) -> Response:
    async with store(req).transaction() as conn:
        existing = (
            await conn.execute(
                select(prompt_templates.c.id).where(
                    prompt_templates.c.slug == slug,
                    prompt_templates.c.deleted_at.is_(None),
                )
            )
        ).first()
        if existing is None:
            raise HTTPException(404, "Prompt template not found.")
        stamp = now()
        await conn.execute(
            prompt_templates.update()
            .where(prompt_templates.c.id == existing.id)
            .values(deleted_at=stamp, updated_at=stamp)
        )
    return Response(status_code=204)
