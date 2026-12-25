import asyncio
import json
import time
from collections.abc import AsyncIterator
from typing import Annotated, Any, Self
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import select

from ...auth.dependencies import require, store
from ...auth.router import Result, response
from ...middleware.idempotency import idempotent
from ...storage.models import ai_runs, audit_logs, now, prompt_templates
from .prompts import SLUG_RE, render_template
from .provider import estimate_tokens, mock_complete, mock_stream_tokens

router = APIRouter(prefix="/v1/ai", tags=["AI"])
Executor = Annotated[str, Depends(require("ai:exec"))]
AI_RATE_LIMIT_RPM = 20


class CompletionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    prompt: str | None = Field(default=None, min_length=1, max_length=8000)
    template_slug: str | None = Field(
        default=None, min_length=2, max_length=80, pattern=SLUG_RE
    )
    variables: dict[str, str] = Field(default_factory=dict)
    model: str | None = Field(default=None, min_length=1, max_length=80)
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)
    json_schema: dict[str, Any] | None = None

    @model_validator(mode="after")
    def require_single_source(self) -> Self:
        has_prompt = self.prompt is not None
        has_template = self.template_slug is not None
        if has_prompt == has_template:
            raise ValueError("Provide exactly one of prompt or template_slug.")
        if has_prompt and self.variables:
            raise ValueError("variables may only be supplied with template_slug.")
        return self


async def _resolve_input(
    req: Request, body: CompletionRequest
) -> tuple[str, str, str, str | None]:
    """Return (resolved_prompt, system_prompt, model, template_slug)."""
    provider = req.app.state.settings.ai_provider
    if provider == "disabled":
        raise HTTPException(503, "AI provider not configured.")
    if provider != "mock":
        raise HTTPException(
            503,
            f"External AI provider '{provider}' requires configured credentials and live adapter activation.",
        )
    if body.template_slug is None:
        assert body.prompt is not None
        return (
            body.prompt,
            "",
            body.model or req.app.state.settings.ai_default_model,
            None,
        )

    async with store(req).transaction() as conn:
        tpl = (
            await conn.execute(
                select(prompt_templates).where(
                    prompt_templates.c.slug == body.template_slug,
                    prompt_templates.c.deleted_at.is_(None),
                )
            )
        ).first()
    if tpl is None:
        raise HTTPException(404, "Prompt template not found.")
    rendered = render_template(tpl.user_template, list(tpl.variables), body.variables)
    return rendered, tpl.system_prompt, body.model or tpl.default_model, tpl.slug


async def _record_run(
    req: Request,
    *,
    run_id: str,
    actor: str,
    template_slug: str | None,
    provider: str,
    model: str,
    input_tokens: int,
    output_tokens: int,
    latency_ms: int,
    status: str,
) -> None:
    """Persist redacted usage metrics and audit event without raw prompt/output text."""
    stamp = now()
    peer = req.client.host if req.client else "unknown"
    async with store(req).transaction() as conn:
        await conn.execute(
            ai_runs.insert().values(
                id=run_id,
                template_slug=template_slug,
                provider=provider,
                model=model,
                input_tokens=input_tokens,
                output_tokens=output_tokens,
                latency_ms=latency_ms,
                status=status,
                created_at=stamp,
                updated_at=stamp,
            )
        )
        await conn.execute(
            audit_logs.insert().values(
                id=str(uuid4()),
                actor_type="api_key",
                actor_id=actor,
                action="ai.run",
                resource_type="ai_run",
                resource_id=run_id,
                request_id=req.state.id,
                ip_address=peer,
                metadata={
                    "provider": provider,
                    "model": model,
                    "template_slug": template_slug,
                    "input_tokens": input_tokens,
                    "output_tokens": output_tokens,
                    "status": status,
                },
                created_at=stamp,
                updated_at=stamp,
            )
        )


@router.get("/providers")
async def list_providers(req: Request, _actor: Executor) -> Result:
    """Return honest AI provider configuration and model discovery metadata."""
    settings = req.app.state.settings
    active = settings.ai_provider
    has_live_openai = active == "openai" and bool(settings.ai_api_key)
    has_live_ollama = active == "ollama" and bool(settings.ai_base_url)
    live_configured = has_live_openai or has_live_ollama
    return response(
        req,
        {
            "active_provider": active,
            "live_configured": live_configured,
            "is_mock": active == "mock",
            "default_model": settings.ai_default_model,
            "providers": [
                {
                    "id": "mock",
                    "name": "Deterministic Test Provider",
                    "kind": "test",
                    "status": "active_mock" if active == "mock" else "standby",
                    "capabilities": ["complete", "stream", "structured_json"],
                    "models": ["nexus-mock-1"],
                    "note": "Credential-free deterministic test provider. Never real LLM inference.",
                },
                {
                    "id": "ollama",
                    "name": "Local Ollama Inference",
                    "kind": "local",
                    "status": "configured" if has_live_ollama else "not_configured",
                    "capabilities": ["complete", "stream"],
                    "models": (
                        [settings.ai_default_model] if has_live_ollama else []
                    ),
                    "note": "Set AI_PROVIDER=ollama and AI_BASE_URL=http://127.0.0.1:11434 for zero-cost local inference.",
                },
                {
                    "id": "openai",
                    "name": "OpenAI-Compatible API",
                    "kind": "external",
                    "status": "configured" if has_live_openai else "not_configured",
                    "capabilities": ["complete", "stream", "structured_json"],
                    "models": (
                        [settings.ai_default_model] if has_live_openai else []
                    ),
                    "note": "Requires explicit AI_PROVIDER=openai and server-side AI_API_KEY within budget.",
                },
            ],
        },
    )


@idempotent(router, "POST", "/complete")
async def complete(req: Request, body: CompletionRequest, writer: Executor) -> Result:
    req.app.state.check_limit(req, f"ai:{writer}", AI_RATE_LIMIT_RPM)
    prompt, system_prompt, model, slug = await _resolve_input(req, body)
    result = mock_complete(
        prompt,
        system_prompt=system_prompt,
        model=model,
        json_schema=body.json_schema,
    )
    run_id = str(uuid4())
    await _record_run(
        req,
        run_id=run_id,
        actor=writer,
        template_slug=slug,
        provider=result.provider,
        model=result.model,
        input_tokens=result.input_tokens,
        output_tokens=result.output_tokens,
        latency_ms=result.latency_ms,
        status="completed",
    )
    return response(
        req,
        {
            "run_id": run_id,
            "provider": result.provider,
            "is_mock": result.provider == "mock",
            "model": result.model,
            "template_slug": slug,
            "output": result.output,
            "usage": {
                "input_tokens": result.input_tokens,
                "output_tokens": result.output_tokens,
                "latency_ms": result.latency_ms,
            },
        },
    )


@router.post(
    "/stream",
    responses={
        200: {
            "description": "Server-Sent Events token stream",
            "content": {"text/event-stream": {"schema": {"type": "string"}}},
        }
    },
)
async def stream(
    req: Request, body: CompletionRequest, actor: Executor
) -> StreamingResponse:
    req.app.state.check_limit(req, f"ai:{actor}", AI_RATE_LIMIT_RPM)
    prompt, system_prompt, model, slug = await _resolve_input(req, body)
    run_id = str(uuid4())
    input_tokens = estimate_tokens(f"{system_prompt}\n{prompt}".strip())

    async def event_stream() -> AsyncIterator[str]:
        started = time.perf_counter()
        chunks: list[str] = []
        status = "completed"
        try:
            async for token in mock_stream_tokens(prompt, model=model):
                if await req.is_disconnected():
                    status = "cancelled"
                    return
                chunks.append(token)
                yield f"event: token\ndata: {json.dumps({'token': token})}\n\n"
            output_tokens = estimate_tokens("".join(chunks))
            latency_ms = max(1, int((time.perf_counter() - started) * 1000))
            await _record_run(
                req,
                run_id=run_id,
                actor=actor,
                template_slug=slug,
                provider="mock",
                model=model,
                input_tokens=input_tokens,
                output_tokens=output_tokens,
                latency_ms=latency_ms,
                status=status,
            )
            done_payload = {
                "run_id": run_id,
                "provider": "mock",
                "is_mock": True,
                "model": model,
                "usage": {
                    "input_tokens": input_tokens,
                    "output_tokens": output_tokens,
                    "latency_ms": latency_ms,
                },
            }
            yield f"event: done\ndata: {json.dumps(done_payload)}\n\n"
        except asyncio.CancelledError:
            latency_ms = max(1, int((time.perf_counter() - started) * 1000))
            await _record_run(
                req,
                run_id=run_id,
                actor=actor,
                template_slug=slug,
                provider="mock",
                model=model,
                input_tokens=input_tokens,
                output_tokens=estimate_tokens("".join(chunks)) if chunks else 0,
                latency_ms=latency_ms,
                status="cancelled",
            )
            raise

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


@router.get("/runs")
async def list_runs(
    req: Request,
    _actor: Executor,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
) -> Result:
    async with store(req).transaction() as conn:
        rows = (
            await conn.execute(
                select(ai_runs)
                .where(ai_runs.c.deleted_at.is_(None))
                .order_by(ai_runs.c.created_at.desc())
                .limit(limit)
            )
        ).all()
    items = [
        {
            "id": r.id,
            "template_slug": r.template_slug,
            "provider": r.provider,
            "model": r.model,
            "input_tokens": r.input_tokens,
            "output_tokens": r.output_tokens,
            "latency_ms": r.latency_ms,
            "status": r.status,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
    return response(
        req,
        {
            "items": items,
            "summary": {
                "count": len(items),
                "total_input_tokens": sum(r.input_tokens for r in rows),
                "total_output_tokens": sum(r.output_tokens for r in rows),
            },
        },
    )
