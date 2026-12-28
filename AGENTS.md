# AGENTS.md

# Nexus Personal API

AI agent operating instructions for the `nexus-personal-api` repository. Read this before writing code, running tests, or opening PRs.

## Repository Purpose

A personal API service with a SpaceX-inspired design system and Samsung.com / One UI console frontend. Monorepo with three workspaces:

- **`apps/core`** — Python/FastAPI backend (uv, SQLAlchemy, Alembic, pytest, ruff, mypy)
- **`apps/gateway`** — Hono-based API gateway (pnpm, TypeScript, vitest, tsx)
- **`apps/console`** — Next.js 16 React frontend (pnpm, TypeScript, Playwright, Tailwind CSS)

## Stack

| Layer | Technology | Version | Location |
|-------|-----------|---------|----------|
| Backend | Python | >=3.13 | `apps/core/` |
| Backend framework | FastAPI | latest | `apps/core/src/nexus_core/` |
| Backend package manager | uv | pnpm@11.25.0 | `uv sync` |
| Backend tests | pytest | >=8 | `apps/core/tests/` |
| Backend lint | ruff | latest | `uv run ruff check` |
| Backend format | ruff format | latest | `uv run ruff format --check` |
| Backend types | mypy | strict | `uv run mypy src` |
| Backend migrations | Alembic | latest | `uv run alembic upgrade head` |
| Gateway | Hono | ^4 | `apps/gateway/` |
| Gateway package manager | pnpm | ^11 | `pnpm install` |
| Gateway tests | vitest | ^4 | `apps/gateway/gateway.test.ts` |
| Console | Next.js | ^16 | `apps/console/` |
| Console package manager | pnpm | ^11 | `pnpm install` |
| Console tests | Playwright | latest | `apps/console/tests/` |
| Design system | SpaceX-inspired | black/white photo-led | `DESIGN.md`, `DESIGN.spacex.md` |
| Deployment | Render | render.yaml | `render.yaml`, `infra/` |

## Local Setup

### Prerequisites

- Python >=3.13 (with `uv`)
- Node.js >=22 (with `pnpm`)
- Git

### Backend (`apps/core`)

```bash
cd apps/core
uv sync --locked
uv run pytest --cov=nexus_core
uv run ruff check
uv run ruff format --check
uv run mypy src
uv run alembic upgrade head
```

Smoke test (starts the server on port 18273 and exercises endpoints):

```bash
bash infra/scripts/smoke-test.sh
```

### Gateway (`apps/gateway`)

```bash
cd apps/gateway
pnpm install
pnpm run typecheck   # tsc --noEmit
pnpm run test        # vitest run
pnpm run dev         # tsx src/server.ts
```

### Console (`apps/console`)

```bash
cd apps/console
pnpm install
pnpm run typecheck   # tsc --noEmit
pnpm run test        # playwright test
pnpm run build       # next build --webpack
pnpm run dev         # next dev -p 5173
```

### Full monorepo verification (from repo root)

```bash
make lint
make test
```

Individual targets: `make dev`, `make migrate`, `make smoke`, `make gateway`, `make console`.

## SpaceX-Inspired UI Design Reference

The marketing-facing design follows the **SpaceX-inspired design system** documented in:

- `DESIGN.md` — full design token specification (colors, typography, layout, components, breakpoints)
- `DESIGN.spacex.md` — SpaceX design reference and analysis

### Key design principles

- **Pure black canvas** (`#000000`) for marketing pages; white (`#ffffff`) only on the shop site.
- **Display typography**: uppercase D-DIN-Bold at 80px display-xxl, tight vertical leading (0.95), positive horizontal tracking (1.6px).
- **Single ghost-outlined pill CTA per band** (32px radius, never filled, never accent-colored).
- **Full-bleed photography or autoplaying video** as the dominant decorative element; type sits directly on imagery with no scrim or gradient overlay.
- **All-caps eyebrow microtext** with positive letter-spacing.
- **Fixed top nav** overlaid on photography (transparent, no opaque background).
- **No brand accent colors** — black, white, and photography are the entire palette.
- **No drop shadows, blurs, glows, or gradient overlays** — depth is photographic only.

When modifying UI components, reference `DESIGN.md` tokens directly (`{colors.canvas-night}`, `{button-ghost-on-dark}`, `{rounded.pill}`, `{typography.display-xxl}`, etc.).

## Safety & Cost Guardrails

### External AI providers

External AI (OpenAI, Anthropic, Gemini, OpenAI-compatible) is **disabled by default** (`ai_provider = "mock"`). To enable:

1. Set `ALLOW_EXTERNAL_AI=true` explicitly.
2. Set `AI_API_KEY` with a valid provider key.
3. Set `AI_MODEL` to a non-empty model name.
4. For `openai_compatible`, `AI_BASE_URL` must use `https://` with a valid hostname.

External AI calls are never made in tests. Tests use mock providers and synthetic fixtures only. No live network calls are made in any test.

### Secrets

- Never commit real API keys, passwords, or tokens to the repository.
- Use `.env.example` as a template; create `.env` locally with dummy values for development.
- `ai_api_key`, `webhook_secret`, `inbound_secret`, `cron_secret`, and `backup_secret` require minimum length 32 characters when set.
- Tests run with `STORAGE_MODE=memory`, `CACHE_MODE=memory`, `AI_PROVIDER=mock`, `ALLOW_WEBHOOK_DELIVERY=false`.

### Rate limits

- Default rate limit: 120 requests per minute (`rate_limit_rpm`).
- Max request body: 1,048,576 bytes (`max_request_bytes`).
- Trusted proxy hops: 0 by default.

### Database

- Storage modes: `memory` (default, tests), `sqlite`, `postgres`.
- SQLite/Postgres database URL must match the storage mode prefix.
- Redis cache URL must start with `redis://` or `rediss://` when `cache_mode = redis`.

## Pull Request Checklist

Before opening a PR:

- [ ] `make lint` passes (backend ruff + ruff format + mypy; frontend typecheck for gateway and console)
- [ ] `make test` passes (backend pytest; gateway vitest; console playwright/build)
- [ ] `git diff --check` is clean (no whitespace or conflict markers)
- [ ] No secrets or API keys committed
- [ ] No external AI provider enabled in test configuration
- [ ] Design system tokens referenced from `DESIGN.md` for any UI changes
- [ ] PR targets `main` branch; not a draft unless work is in progress

## Emergency Contacts / Handoff

- `ANTIGRAVITY_HANDOFF.md` — project handoff and continuation notes
- `ARCHITECTURE.md` — system architecture overview
- `SECURITY.md` — security policy
