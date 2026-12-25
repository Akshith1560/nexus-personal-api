# NEXUS — Phase 8.2 Acceptance Matrix

**Release Candidate Branch**: `rc/phase8-live-one-ui-stabilization`  
**Prior Verified Checkpoint**: `215478d1583d039c4b1199127ed5f229554b9bb1`  
**Stable Main**: `59270fa` (untouched until 100% of CI gates pass)  
**Authoritative CI Evidence**:
- **Run #23 (`00a6a31`)**:
  - `Nexus checks` (`51825349890`): `core` **PASS** (92/92 unit + 58/58 Postgres/Redis service integration), `gateway` **PASS** (9/9), `console` **FAIL** (`run-live-e2e.sh` — 9 PASS, 6 FAIL per owner review).
  - `Lighthouse` (`51825349804`): **PASS** + `lighthouse-reports` artifact (`1,821,683 bytes`).
- **Run #24 (`215478d`)**:
  - `Nexus checks` (`51830284719`): `core` **PASS**, `gateway` **PASS**, `console` **FAIL** (`run-live-e2e.sh`; Step 13 uploaded `playwright-failure-artifacts`, `29,876 bytes`, artifact ID `17865288211`).
  - `Lighthouse` (`51830284700`): **PASS** + `lighthouse-reports` artifact (`1,995,353 bytes`, artifact ID `17866430648`).
- **Log Access Note**: Raw GitHub Actions job logs and artifact ZIP downloads return HTTP 403/401 to unauthenticated API callers. Source-level hardening targets the exact failure areas documented by the owner (`connectBackendOnly()` hydration/race, `/hub/notes/[id]` editor loading/dirty/restore, `/hub/expenses` parallel summary loading + semantic region assertions).

| Gate / Criterion | Status | Evidence / Verification |
|---|---|---|
| Backend core lint, format, strict mypy, tests (`verify.py`) | **PASS (Run #23/#24)** | `92/92 PASS`, `94%` local coverage, `0` ruff/mypy errors |
| Docker Postgres + Redis (`verify-services.sh`) | **PASS (Run #23/#24)** | `58/58 PASS` with `CACHE_NAMESPACE` isolation; production `120 rpm` atomic Lua limits preserved |
| Webhook outbox atomic claiming, HMAC, SSRF | **PASS (Run #23/#24)** | Optimistic-lock lease claim verified in `core` job |
| Typed Hono Edge Gateway (`@nexus/gateway`) | **PASS (Run #23/#24)** | `typecheck` + `9/9 PASS` |
| Console TypeScript & Next.js 16 production build | **PASS (Local + Run #24)** | `tsc --noEmit` (`0` errors), `next build --webpack` (`42/42` routes) |
| Lighthouse CI & report artifact retention | **PASS (Run #23/#24)** | `lighthouse-reports` retained (`1,995,353 bytes` on Run #24) |
| Connectivity settings reliability & race guard | **PASS (Code/Build) / UNVERIFIED (CI)** | Synced `urlDraft`/`keyDraft`, explicit `id`/`htmlFor`, URL validation, `refreshSeqRef` stale-response guard |
| Notes detail editor (loading, dirty guard, restore) | **PASS (Code/Build) / UNVERIFIED (CI)** | Added loading status, `beforeunload` dirty guard, revision `Restore to editor`, explicit labels |
| Expense multi-currency summary & semantic selectors | **PASS (Code/Build) / UNVERIFIED (CI)** | Parallelized list+summary fetch, added `role="region"` + `aria-label` + `data-currency` |
| Playwright live-backend E2E (`run-live-e2e.sh`) | **UNVERIFIED (Awaiting Run #25)** | Fixes committed on `rc/phase8-live-one-ui-stabilization`; inspect `playwright-failure-artifacts` if any test still fails |
| Phase 9 (Real AI providers, deployment hardening, cleanup) | **HELD (Entry Gate)** | Begins only after `console` E2E reaches 100% PASS and `rc/phase8-live-one-ui-stabilization` merges into `main` |
