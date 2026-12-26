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

## Phase 8 — Live One UI Stabilization, Performance Recovery & Production Certification (2026-12-25)
- **Branch**: `rc/phase8-live-one-ui-stabilization` (base `b06499f` + cherry-picked `c773da8` webhooks/Redis/gateway; `main` untouched).
- **CI Failures Addressed**:
  - `51814216758` (`hub.spec.ts` 5 failures on old SPA `Hub` button; `workspace.spec.ts` Axe contrast failure on `.quick-tile.active > span`).
  - `51814216754` (Lighthouse Performance `70/100`, CLS `0.4009`).
- **Engineering Changes**:
  - Font & CLS recovery: `next/font/google` (`Inter`, `Plus_Jakarta_Sans`, `adjustFontFallback: true`), removed `@import`, locked `.art` to `240x240` with `contain: layout size style`, removed `@react-three/drei` `<Environment>`, switched 3D `<Sculpture />` to interaction-activated facade over instant `<NexusEmblemSvg />`.
  - Accessibility: Semantic `--active-bg`/`--active-fg` tokens across all 3 themes × 4 accents; tightened light `--warn` (`#92400e`); added `.heat` 90-day heatmap CSS; expanded `workspace.spec.ts` to audit all 12 theme×accent combinations with Axe.
  - Live Hub & E2E: Migrated `habits.tsx`, `expenses.tsx`, `transfer.tsx` to `useNexus().apiBase`; rewrote `hub.spec.ts` for App Router links across `320px`/`800px`/`1280px`; added `infra/scripts/run-live-e2e.sh` and wired `.github/workflows/ci.yml` to run Playwright against a live isolated FastAPI + SQLite server; added `.gitattributes` (`*.sh text eol=lf`).
- **Verified Local Checks**: Backend `verify.py` (`89 passed`, `94%` coverage, `0` ruff/mypy errors), Gateway (`typecheck` + `6/6 passed`), Console (`typecheck` + `42/42` routes built), live SQLite Alembic + FastAPI smoke (`PASS`), shell syntax (`PASS`).
- **Pending CI Verification**: Playwright Chromium execution, Lighthouse CI scores, Docker Postgres/Redis `verify-services.sh`.

## Phase 8.1 — Distributed Reliability, Live Functionality & Release Certification (2026-12-25)
- **Branch**: `rc/phase8-live-one-ui-stabilization` (checkpoint `adfe37cc3aff22e675106cc48ef1ec8c74005f8b`; `main` untouched).
- **Authoritative CI Evidence (`adfe37c`)**:
  - `Nexus checks` (`51818078728`): unit `89/89 PASS` (`92%`), Postgres migrations `PASS`, Redis primitives `PASS`, Gateway `PASS`, Console `42/42 PASS`, Live FastAPI `PASS`; `verify-services.sh` `41 PASS / 14 FAIL` (HTTP 429 shared Redis rate-limit bucket); Playwright `5 PASS / 6 FAIL` (`hub.spec.ts` heading strict-mode collision + `800px` sidebar link mismatch).
  - `Lighthouse` (`51818078817`): **PASS**.
- **Root Causes & Fixes**:
  - **Distributed Rate-Limiting Isolation**: Added `CACHE_NAMESPACE` (`config.py`, `RedisCache`, `MemoryCache`, `factory.py`) and per-test `autouse` isolation in `apps/core/tests/conftest.py` so tests never collide on `nexus:rl:ip:testclient` while production `rate_limit_rpm=120` and atomic Lua enforcement remain unchanged. Added window-expiry, cross-instance namespace isolation, and restart persistence tests in `test_redis_primitives.py`.
  - **Webhook Concurrency Fix**: Discovered and fixed a real concurrent duplicate-delivery race in `apps/core/src/nexus_core/modules/webhooks/outbox.py` via atomic optimistic-lock lease claiming (`attempts` + `next_retry_at` predicate) without schema changes. Verified bounded retries, restart recovery, and concurrent worker deduplication in `test_webhooks.py`.
  - **Playwright Locator & Live Persistence Certification**: Scoped `hub.spec.ts` heading assertions to `main` `h1`, fixed `800px` sidebar navigation to click `"Hub"`, added `AuthGate` + reload persistence E2E test, and expanded `workspace.spec.ts` across `320/760/761/800/1080/1081/1280px` + 12 One UI Axe checks.
  - **Hono Gateway & Lighthouse Artifact Retention**: Expanded `apps/gateway/tests/gateway.test.ts` to `9/9 PASS` (`X-Request-ID` sanitization, mutation body forwarding, 401/403 passthrough, CORS preflight, config validation) and added SHA-pinned `actions/upload-artifact@043fb46...` (`v7.0.1`) to `.github/workflows/lighthouse.yml`.
- **Verified Local Checks**: `verify.py` (`92 passed`, `94%` coverage, `0` ruff/mypy issues), Gateway (`typecheck` + `9/9 passed`), Console (`typecheck` + `42/42` routes built).
- **Pending CI Verification**: Docker `verify-services.sh`, Playwright Chromium `run-live-e2e.sh`, Lighthouse CI + report artifact upload.

## Phase 8.2 — Connectivity, Notes Editor & Expense Summary Hardening (2026-12-26)
- **Branch**: `rc/phase8-live-one-ui-stabilization` (base `215478d1583d039c4b1199127ed5f229554b9bb1`; `main` untouched).
- **Authoritative CI Reconciled**:
  - Run #23 (`51825349890` / `51825349804`): `core` **PASS** (92/92 unit + 58/58 Postgres/Redis), `gateway` **PASS** (9/9), `Lighthouse` **PASS** (`1,821,683 bytes`), `console` **FAIL** (9 PASS, 6 FAIL).
  - Run #24 (`51830284719` / `51830284700`): `core` **PASS**, `gateway` **PASS**, `Lighthouse` **PASS** (`1,995,353 bytes`), `console` **FAIL** (`playwright-failure-artifacts` `29,876 bytes` uploaded).
- **Confirmed Code Improvements**:
  - `nexus-context.tsx`: Added `refreshSeqRef` sequence guard against overlapping `/health` probe races.
  - `settings/connectivity/page.tsx`: Synced `urlDraft`/`keyDraft`, explicit `id`/`htmlFor` associations, HTTP(S) URL validation, and `role="status"` feedback.
  - `hub/notes/[id]/page.tsx`: Added loading state, dirty indicator + `beforeunload` warning, `Restore to editor` revision action, and explicit labels.
  - `expenses.tsx`: Parallelized list + summary fetch via `Promise.all` and added semantic `role="region"` + `aria-label` + `data-currency` summary cards.
  - `hub.spec.ts`: Added note-editor readiness wait, revision restoration test, and semantic currency summary assertions.
- **Note on Log Access**: Unauthenticated GitHub API returns 403 for raw job logs; if Run #25 still fails, download `playwright-failure-artifacts` from the Actions UI and share the failing test names/trace summary.

## Phase 8.3 — Systemic Loopback Rate-Limit Isolation & Async State Consistency (2026-12-26)
- **Branch**: `rc/phase8-live-one-ui-stabilization` (base `62868cacf64d784ede59514159ced74e71e78525`; `main` untouched).
- **Authoritative CI Reconciled**:
  - Run #25 (`51831014009` / `51831014025`): `core` **PASS**, `gateway` **PASS**, `Lighthouse` **PASS** (`1,992,852 bytes`), `console` **FAIL** (Step 12 `run-live-e2e.sh`; `playwright-failure-artifacts` `25,897 bytes`, ID `17865912053`).
- **Systemic Root Cause Identified**:
  - `apps/core/src/nexus_core/main.py` enforces `settings.rate_limit_rpm` (`120 rpm` default) on ALL endpoints including `/health`, `/ready`, and Hub CRUD. Running 15 Playwright tests across 2 workers against a single `127.0.0.1:8010` server—compounded by 5-request `refreshAll()` calls after every Hub mutation—exhausted the loopback IP bucket and triggered cascading `HTTP 429` failures.
- **Engineering Changes**:
  - `infra/scripts/run-live-e2e.sh`: Added per-run `CACHE_NAMESPACE="nexus-e2e-$$"` and `RATE_LIMIT_RPM="${NEXUS_E2E_RATE_LIMIT_RPM:-2000}"` strictly for the isolated E2E loopback server (production `rate_limit_rpm=120` preserved).
  - `apps/console/src/lib/nexus-context.tsx`: Added `refreshMetrics()` (1 `GET /v1/system/metrics` vs 5 requests) and `AbortController` (`refreshAbortRef`) to cancel overlapping `refreshAll()` probes alongside `refreshSeqRef`.
  - `apps/console/src/app/hub/bookmarks/page.tsx`, `trash/page.tsx`, `notes/page.tsx`, `notes/[id]/page.tsx`, `transfer/page.tsx`, and `apps/console/src/app/expenses.tsx`: Added `loadSeqRef` stale-response guards, authoritative immediate server-response state updates on mutations, and replaced `refreshAll()` with `refreshMetrics()`.
- **Verified Local Checks**: `bash -n infra/scripts/run-live-e2e.sh` (`PASS`), `pnpm --filter @nexus/console typecheck` (`0` errors), `pnpm --filter @nexus/console build` (`42/42` routes).
- **Pending CI Verification**: Run #26 `Nexus checks` (`console` job / `run-live-e2e.sh`) and `Lighthouse`.
