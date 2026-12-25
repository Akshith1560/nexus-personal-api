# NEXUS — Phase 8.1 Acceptance Matrix

**Release Candidate Branch**: `rc/phase8-live-one-ui-stabilization`  
**Verified Checkpoint**: `adfe37cc3aff22e675106cc48ef1ec8c74005f8b`  
**Stable Main**: `59270fa` (untouched until all mandatory CI gates pass)  
**Authoritative CI Baseline (`adfe37c`)**:
- `Nexus checks` (`51818078728`): Backend unit tests `89/89 PASS` (`92%` CI coverage), PostgreSQL migrations `PASS`, Redis primitives `PASS`, Hono gateway `PASS`, Console TypeScript `PASS`, Next.js build `42/42 PASS`, Live FastAPI startup `PASS`; Service integration tests `41 PASS / 14 FAIL` (HTTP 429 shared Redis rate-limit bucket); Browser tests `5 PASS / 6 FAIL` (`hub.spec.ts` heading strict-mode collision + `800px` sidebar link text).
- `Lighthouse` (`51818078817`): **PASS** (`Performance >= 95`, `CLS <= 0.05`, `Accessibility >= 98`, `Best practices >= 95`, `SEO >= 95`).

| Gate / Criterion | Status | Evidence / Verification |
|---|---|---|
| Backend core lint, format, strict mypy, tests (`verify.py`) | **PASS** | `92 passed in 11.16s`, `94%` coverage, `0` ruff errors, `61` files formatted, `0` mypy strict errors across `41` files. |
| Distributed rate-limiting namespace isolation (`CACHE_NAMESPACE`) | **PASS (Local) / UNVERIFIED (CI Docker Redis)** | Added `CACHE_NAMESPACE` (`config.py`, `RedisCache`, `MemoryCache`, `factory.py`) + per-test `autouse` isolation in `conftest.py` without changing production `rate_limit_rpm=120` or atomic Lua script. Added expiry, cross-instance isolation, and restart persistence tests (`test_redis_primitives.py`). Awaiting CI `verify-services.sh` run (`55/55` target). |
| Webhook outbox atomic claiming, bounded retries, HMAC, SSRF | **PASS** | Fixed concurrent duplicate-delivery race in `outbox.py` via optimistic-lock lease claim (zero schema change, SQLite/PostgreSQL parity). Verified in `test_webhooks.py` (`test_webhook_bounded_retry_exhaustion_and_restart_recovery`, SSRF blocking, HMAC verification). |
| Typed Hono Edge Gateway (`@nexus/gateway`) | **PASS** | `pnpm --filter @nexus/gateway typecheck` (`0` errors) and `vitest run` (`9/9 passed`): OpenAPI parity, 404/405 fail-closed, header stripping, `X-Request-ID` sanitization, body forwarding, 401/403 passthrough, SSE streaming, 502/504, CORS preflight, config validation. |
| Console TypeScript & Next.js 16 production build | **PASS** | `tsc --noEmit` (`0` errors), `next build --webpack` (`42/42` routes compiled & prerendered). |
| Playwright Personal Hub & Responsive E2E (`hub.spec.ts`, `workspace.spec.ts`) | **PASS (Code/TS) / UNVERIFIED (CI Chromium)** | Fixed `hub.spec.ts` heading locator (`main` `h1`) and `800px` sidebar link (`"Hub"`), added `AuthGate` + reload persistence E2E test, and expanded `workspace.spec.ts` across `320/760/761/800/1080/1081/1280px` + 12 One UI Axe theme×accent checks. Awaiting CI Chromium run (`run-live-e2e.sh`). |
| Lighthouse CI & report artifact retention | **PASS (CI `51818078817`) / UPDATED** | Preserved all Lighthouse thresholds intact; added SHA-pinned `actions/upload-artifact@043fb46...` (`v7.0.1`, `include-hidden-files: true`) in `.github/workflows/lighthouse.yml` to retain `.lighthouseci` reports for 14 days. |
| Docker Postgres + Redis `verify-services.sh` live execution | **BLOCKED (Sandbox)** | No Docker daemon in sandbox VM; live execution runs in GitHub Actions `core` job. |
| Production cloud deployment (Vercel / Render / Neon) | **BLOCKED (Credentials)** | No external deployment tokens in sandbox; requires user push & platform secrets. |
