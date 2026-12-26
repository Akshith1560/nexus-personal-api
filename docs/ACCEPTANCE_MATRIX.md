# NEXUS — Phase 8.3 Acceptance Matrix

**Release Candidate Branch**: `rc/phase8-live-one-ui-stabilization`  
**Prior Verified Checkpoint**: `62868cacf64d784ede59514159ced74e71e78525`  
**Stable Main**: `59270fa` (untouched until 100% of CI gates pass)  
**Authoritative CI Evidence**:
- **Run #23 (`00a6a31`)**:
  - `Nexus checks` (`51825349890`): `core` **PASS** (92/92 unit + 58/58 Postgres/Redis service integration), `gateway` **PASS** (9/9), `console` **FAIL** (`run-live-e2e.sh` — 9 PASS, 6 FAIL).
  - `Lighthouse` (`51825349804`): **PASS** + `lighthouse-reports` artifact (`1,821,683 bytes`).
- **Run #24 (`215478d`)**:
  - `Nexus checks` (`51830284719`): `core` **PASS**, `gateway` **PASS**, `console` **FAIL** (`run-live-e2e.sh` — 8 PASS, 7 FAIL; `playwright-failure-artifacts` `29,876 bytes`, artifact ID `17865288211`).
  - `Lighthouse` (`51830284700`): **PASS** + `lighthouse-reports` artifact (`1,995,353 bytes`, artifact ID `17866430648`).
- **Run #25 (`62868ca`)**:
  - `Nexus checks` (`51831014009`): `core` **PASS** (`160239604599`), `gateway` **PASS** (`160239604598`), `console` **FAIL** (`160239604323`, Step 12 `run-live-e2e.sh`; `playwright-failure-artifacts` `25,897 bytes`, artifact ID `17865912053`).
  - `Lighthouse` (`51831014025`): **PASS** (`160239604098`) + `lighthouse-reports` artifact (`1,992,852 bytes`, artifact ID `17866531636`).
- **Log Access Note**: Raw GitHub Actions job logs and artifact ZIP downloads return HTTP 403/401 to unauthenticated API callers.

| Gate / Criterion | Status | Evidence / Verification |
|---|---|---|
| Backend core lint, format, strict mypy, tests (`verify.py`) | **PASS (Run #23/#24/#25)** | `92/92 PASS`, `94%` local coverage, `0` ruff/mypy errors |
| Docker Postgres + Redis (`verify-services.sh`) | **PASS (Run #23/#24/#25)** | `58/58 PASS` with `CACHE_NAMESPACE` isolation; production `rate_limit_rpm=120` preserved |
| Webhook outbox atomic claiming, HMAC, SSRF | **PASS (Run #23/#24/#25)** | Optimistic-lock lease claim verified in `core` job |
| Typed Hono Edge Gateway (`@nexus/gateway`) | **PASS (Run #23/#24/#25)** | `typecheck` + `9/9 PASS` |
| Console TypeScript & Next.js 16 production build | **PASS (Local Phase 8.3)** | `tsc --noEmit` (`0` errors), `next build --webpack` (`42/42` routes) |
| Lighthouse CI & report artifact retention | **PASS (Run #23/#24/#25)** | `lighthouse-reports` retained (`1,992,852 bytes` on Run #25) |
| E2E loopback rate-limit isolation (`run-live-e2e.sh`) | **PASS (Syntax) / UNVERIFIED (CI)** | `CACHE_NAMESPACE="nexus-e2e-$$"` + `RATE_LIMIT_RPM="${NEXUS_E2E_RATE_LIMIT_RPM:-2000}"` isolated strictly to local E2E server; production `120 rpm` untouched |
| Async connection state machine (`nexus-context.tsx`) | **PASS (Build) / UNVERIFIED (CI)** | Added `AbortController` (`refreshAbortRef`) cancelling overlapping probes + lightweight `refreshMetrics()` (1 request vs 5) |
| Hub authoritative mutations & `loadSeqRef` race guards | **PASS (Build) / UNVERIFIED (CI)** | Bookmarks, Trash, Notes, Note Detail, Transfer, and Expenses updated to avoid stale overwrites and 5× request amplification |
| Playwright live-backend E2E (`run-live-e2e.sh`) | **UNVERIFIED (Awaiting Run #26)** | Systemic rate-limit + request-amplification fixes committed on `rc/phase8-live-one-ui-stabilization` |
| Phase 9 (Real AI providers, deployment hardening, cleanup) | **HELD (Entry Gate)** | Begins only after `console` E2E reaches 100% PASS and `rc/phase8-live-one-ui-stabilization` merges into `main` |
