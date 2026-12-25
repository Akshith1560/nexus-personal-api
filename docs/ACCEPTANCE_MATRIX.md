# NEXUS — Phase 8.1 Acceptance Matrix

**Release Candidate Branch**: `rc/phase8-live-one-ui-stabilization`  
**Verified Checkpoint**: `00a6a31868d8e9eb576bd5d9c1fba855deb86051`  
**Stable Main**: `59270fa` (untouched until 100% of CI gates pass)  
**Authoritative CI Runs (`00a6a31`)**:
- `Lighthouse` (`51825349804`): **PASS** + `lighthouse-reports` artifact uploaded (`1,821,683 bytes`).
- `Nexus checks` (`51825349890`):
  - `core` (`160221539227`): **PASS** (`python infra/scripts/verify.py` + `bash infra/scripts/verify-services.sh` Docker Postgres & Redis — 100% PASS, zero HTTP 429 collisions).
  - `gateway` (`160221539285`): **PASS** (`typecheck` + `vitest run` `9/9`).
  - `console` (`160221538873`): `typecheck` PASS, `next build` (`42/42`) PASS, `run-live-e2e.sh` failed on new `AuthGate` test clicking `Open Bookmarks` prior to unlocking `/hub`'s `<AuthGate>` — fixed in `hub.spec.ts` + Playwright failure artifact upload added in `.github/workflows/ci.yml`.

| Gate / Criterion | Status | Evidence / Verification |
|---|---|---|
| Backend core lint, format, strict mypy, tests (`verify.py`) | **PASS (CI `51825349890`)** | `92/92 passed`, `94%` local coverage, `0` ruff/mypy errors |
| Docker Postgres + Redis service integration (`verify-services.sh`) | **PASS (CI `51825349890`)** | `core` job `160221539227` Step 7 **PASS** with `CACHE_NAMESPACE` isolation; production `120 rpm` atomic Lua limits preserved |
| Webhook outbox atomic claiming, bounded retries, HMAC, SSRF | **PASS (CI `51825349890`)** | Optimistic-lock lease claiming in `outbox.py` verified in `core` job |
| Typed Hono Edge Gateway (`@nexus/gateway`) | **PASS (CI `51825349890`)** | `gateway` job `160221539285` **PASS** (`typecheck` + `9/9` tests) |
| Console TypeScript & Next.js 16 production build | **PASS (CI `51825349890` + Local)** | `tsc --noEmit` (`0` errors), `next build --webpack` (`42/42` routes) |
| Lighthouse CI & report artifact retention | **PASS (CI `51825349804`)** | `audit` job `160221538471` **PASS** + `lighthouse-reports` (`1,821,683 bytes`) uploaded |
| Playwright live-backend E2E (`run-live-e2e.sh`) | **FIXED / AWAITING CI RE-RUN** | Fixed `AuthGate` test order on `/hub` in `hub.spec.ts`; added failure artifact upload in `ci.yml` |
| Production cloud deployment (Vercel / Render / Neon) | **BLOCKED (Credentials)** | Deferred to Phase 9 after `rc/phase8-live-one-ui-stabilization` merges cleanly into `main` |
