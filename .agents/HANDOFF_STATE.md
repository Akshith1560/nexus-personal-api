# NEXUS Handoff State

- **Active Branch**: `rc/phase8-live-one-ui-stabilization`
- **Prior Verified Checkpoint**: `62868cacf64d784ede59514159ced74e71e78525`
- **Authoritative CI Evidence**:
  - Run #23 (`00a6a31`): `core` **PASS** (92/92 unit, 58/58 Postgres/Redis), `gateway` **PASS** (9/9), `Lighthouse` **PASS** (`1,821,683 bytes`), `console` **FAIL** (9 PASS / 6 FAIL).
  - Run #24 (`215478d`): `core` **PASS**, `gateway` **PASS**, `Lighthouse` **PASS** (`1,995,353 bytes`), `console` **FAIL** (8 PASS / 7 FAIL; `playwright-failure-artifacts` `29,876 bytes`, ID `17865288211`).
  - Run #25 (`62868ca`): `core` **PASS**, `gateway` **PASS**, `Lighthouse` **PASS** (`1,992,852 bytes`, ID `17866531636`), `console` **FAIL** (Step 12 `run-live-e2e.sh`; `playwright-failure-artifacts` `25,897 bytes`, ID `17865912053`).
- **Phase 8.3 Systemic Root Cause & Fixes**:
  - **Root Cause**: `apps/core/src/nexus_core/main.py` applies `rate_limit_rpm=120` to ALL endpoints (including `/health`, `/ready`, and Hub CRUD). All 15 Playwright tests ran against one `127.0.0.1:8010` loopback server with 2 workers, and every Hub mutation called `refreshAll()` (5 requests), triggering self-inflicted `HTTP 429` cascades across connectivity, bookmarks, trash, notes, habits, expenses, and transfer.
  - `infra/scripts/run-live-e2e.sh`: Added per-run `CACHE_NAMESPACE="nexus-e2e-$$"` and `RATE_LIMIT_RPM="${NEXUS_E2E_RATE_LIMIT_RPM:-2000}"` (production `120 rpm` unchanged).
  - `apps/console/src/lib/nexus-context.tsx`: Added `refreshMetrics()` (1 request instead of 5) and `AbortController` (`refreshAbortRef`) cancelling overlapping `refreshAll()` probes alongside `refreshSeqRef`.
  - `apps/console/src/app/hub/bookmarks/page.tsx`, `trash/page.tsx`, `notes/page.tsx`, `notes/[id]/page.tsx`, `transfer/page.tsx`, `apps/console/src/app/expenses.tsx`: Added `loadSeqRef` stale-response guards, authoritative immediate server-response state updates on mutations, and replaced `refreshAll()` with `refreshMetrics()`.
- **Local Verification**: `bash -n infra/scripts/run-live-e2e.sh` **PASS**, `tsc --noEmit` **PASS**, `next build --webpack` **PASS** (`42/42` routes).
- **Stable Main**: `59270fa` (untouched until all mandatory CI gates pass).
- **Phase 9 Status**: Held per Chapter 16 until Run #26 `console` job passes 100%.
