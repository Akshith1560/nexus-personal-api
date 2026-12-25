# NEXUS Project Ledger

## 2026-12-25 — Cycle: Complete Live Conversion, 42-Route App Router, K Removal & Samsung One UI Transformation
- **Base Branch / SHA**: `origin/docs/add-security-policy` (`180221b`, fast-forward descendant of `origin/feat/samsung-ui-production-ready` `b21282a` and `origin/main` `59270fa`).
- **Backend Changes (`apps/core`)**:
  - Added `GET /v1/ai/providers` for honest provider/model discovery (`disabled`, `mock`, `ollama`, `openai`).
  - Added explicit `is_mock` field to AI completion & SSE stream payloads and `503 AI provider not configured` for `AI_PROVIDER=disabled`.
  - Added `uptime_seconds`, `environment`, `ai_configured` to `GET /v1/system/metrics` and new `GET /v1/system/backup/status` endpoint.
  - Synchronized `packages/contracts/openapi.json` via `export_contract.py` and verified 77/77 pytest passing.
- **Frontend Changes (`apps/console`)**:
  - Switched `NEXT_PUBLIC_DEMO_MODE` default from `"true"` to `"false"`; removed silent demo fallback, hardcoded 3-item catalog, and simulated `12 ms` latency.
  - Replaced single-page state tabs with 42 real Next.js 16 App Router routes (`/`, `/playground`, `/api-keys`, `/catalog`, `/hub/*`, `/ai/*`, `/system/*`, `/security/*`, `/settings/*`, `/docs/*`, plus `not-found.tsx`, `error.tsx`, `loading.tsx`).
  - Removed the visible `K` header element completely while preserving `Ctrl/Cmd+K` jump search.
  - Redesigned the 3D NEXUS emblem (`sculpture.tsx` + `art.tsx`) to three crisp beveled cobalt-blue, violet, and cyan interlocking loops with offscreen `IntersectionObserver` pause, reduced-motion support, WebGL disposal, and crisp static SVG fallback.
  - Added Samsung One UI Quick Control Centre (`QuickControlPanel.tsx`) and full token architecture (`globals.css`).
- **Verification**:
  - `cd apps/core && uv run pytest -q` → **77 passed in 8.56s**
  - `pnpm --filter @nexus/console typecheck` → **PASS (0 errors)**
  - `pnpm --filter @nexus/console build` → **PASS (42/42 routes generated)**

### 2026-12-25 — Priority 2/3: Webhook Outbox, Redis Primitives & Typed Hono Gateway
- Added Alembic migration `9b2e4d1a7c3f` (`webhooks.secret_ciphertext`, `webhook_deliveries.last_error`).
- Implemented `nexus_core.modules.webhooks` (`crypto.py`, `outbox.py`, `router.py`) wired into `catalog.py` and `profile.py` transactions.
- Upgraded `Cache` (`MemoryCache` & `RedisCache`) with atomic Lua `rate_limit_hit` and `SET NX EX` `set_if_absent`; upgraded `Replay` idempotency to durable `Cache`-backed storage with Pydantic JSON serialization parity.
- Updated `infra/scripts/verify-services.sh` with Redis atomic lock/rate-limit probes and `tests/test_redis_primitives.py` + `tests/test_webhooks.py`.
- Completed `apps/gateway` typed Hono edge proxy + Vitest parity suite + `.github/workflows/ci.yml` `gateway` job.
