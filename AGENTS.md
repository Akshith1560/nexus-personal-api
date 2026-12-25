# AGENTS.md — NEXUS Personal API Engineering Constitution

## Project Identity
- **Repository**: `https://github.com/Akshith1560/nexus-personal-api`
- **Mission**: Privacy-first, zero-cost ($0 ceiling) Personal API & Personal Intelligence Operating Platform.
- **Design System Invariant**: **Samsung One UI-inspired original NEXUS identity** (supersedes prior Apple Liquid Glass direction for NEXUS). Do not copy proprietary Samsung assets or trademarks.

## Architecture & Source of Truth
- `apps/core`: FastAPI + SQLAlchemy Async + Alembic + OpenAPI 3.1 + RFC 9457 Problem Details (SQLite & PostgreSQL parity; Memory & Redis cache adapters).
- `apps/console`: Next.js 16 App Router + React 19 live-first console (42 verified routes; zero silent demo fallback in production; no visible `K` header element; Three.js interlocking 3-loop 3D emblem with SVG fallback).
- `packages/contracts/openapi.json`: Runtime-synchronized OpenAPI 3.1 contract (regenerate with `cd apps/core && uv run python export_contract.py`).

## Mandatory Engineering Rules
1. **Live-First Production**: `NEXT_PUBLIC_DEMO_MODE` defaults to `"false"`. Never silently fall back to dummy data on API failure; display honest Setup Required or Disconnected states.
2. **Zero-Cost ($0) Ceiling**: Never provision paid tiers, enable overages, or store payment methods.
3. **Credential Safety**: Never store API keys in `localStorage`, `NEXT_PUBLIC_*` env vars, or frontend bundles. Hold session keys strictly in React tab memory.
4. **Honest AI Labeling**: Mock test provider outputs must always carry `is_mock: true` and never be labeled as live LLM inference.
5. **Verification Before Completion**: Run `cd apps/core && uv run pytest -q`, `pnpm --filter @nexus/console typecheck`, and `pnpm --filter @nexus/console build` before declaring any milestone complete.
