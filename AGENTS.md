# NEXUS — Agent Guidelines

## Stack

- `apps/core` — FastAPI (Python 3.13, uv) personal API: profile, catalog, Personal Hub (bookmarks / notes / habits / expenses), AI, system, auth; OpenAPI 3.1 contract lives in `packages/contracts`.
- `apps/gateway` — Hono (Node / TypeScript, vitest) optional API gateway upstream of Core.
- `apps/console` — Next.js 16 + React 19 (pnpm, Tailwind v4, Playwright) browser console on port 5173; talks to Core / gateway over HTTP with scoped API keys.
- Repo root — `package.json` (pnpm workspaces), `Makefile`.

## Local commands (run from the repository root)

- `make dev` — Core (`uvicorn`, port 8000).
- `make console` — `pnpm --filter @nexus/console dev` (port 5173).
- `make gateway` — `pnpm --filter @nexus/gateway dev` (port 8787).
- `make lint` — Core: `ruff check` + `ruff format --check` + `mypy src`; gateway + console: `typecheck`.
- `make test` — Core: `pytest --cov=nexus_core`; gateway: `vitest run`; console: `build` + Playwright `test`.
- Console only: `cd apps/console && pnpm typecheck && pnpm build && pnpm test`.
- Portable core checks: `python infra/scripts/verify.py` (Python 3.11+, uv; in-memory / temp SQLite).
- Service integration (Linux/WSL + Docker): `bash infra/scripts/verify-services.sh`.

## Privacy / zero-cost invariants

- No secrets in `NEXT_PUBLIC_*` variables; never commit `.env`, `MASTER_API_KEY`, `JWT_SECRET`, or other credentials. `NEXT_PUBLIC_DEMO_MODE` / `NEXT_PUBLIC_API_URL` are public build settings only.
- Default storage is in-memory SQLite (cleared on restart); persistence needs explicit `STORAGE_MODE=sqlite|postgres` opt-in.
- External AI and webhook delivery are opt-in (`ALLOW_EXTERNAL_AI`, `ALLOW_WEBHOOK_DELIVERY`) and require explicit keys/URLs.
- UI design is black-and-white only per `DESIGN.spacex.md`: no SpaceX trademarks, logos, wordmarks, or assets; NEXUS branding, copy, endpoints, and auth are preserved 100%.

## Branch / PR rules

- Work on feature branches off `main`; never commit directly to `main`, never force-push, never expose secrets.
- Console changes must pass `pnpm typecheck`, `pnpm build`, and `pnpm test` (Playwright incl. axe accessibility checks) before a PR is opened.
- Core changes must pass `ruff check`, `ruff format --check`, `mypy`, and `pytest`.
- Keep PRs scoped; review visual diffs against `DESIGN.md` / `DESIGN.spacex.md`.
