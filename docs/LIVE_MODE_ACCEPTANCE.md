# NEXUS — Live Mode Acceptance Verification (Phase 8.1)

- **Production Default**: `NEXT_PUBLIC_DEMO_MODE` defaults strictly to `"false"` in `apps/console/src/lib/env.ts`.
- **Zero Silent Mock Fallbacks**:
  - `apps/console/src/app/habits.tsx`: Removed `demo` flag and `sample()` synthetic generator; all requests use `useNexus().apiBase`.
  - `apps/console/src/app/expenses.tsx`: Removed `demo` flag and `demoSummary()` client-side mock aggregator; all requests use `useNexus().apiBase`.
  - `apps/console/src/app/transfer.tsx`: Migrated from static `env.ts` `base` to dynamic `useNexus().apiBase`.
- **Credential Hygiene & Persistence Verification**:
  - Scoped API keys (`X-API-Key`) live exclusively in React tab memory (`NexusContext`) and are never written to `localStorage`, `sessionStorage`, cookies, or `NEXT_PUBLIC_*` bundles.
  - `apps/console/tests/hub.spec.ts` explicitly verifies that unauthenticated Hub access renders `AuthGate`, `localStorage` never contains the API key, reloading drops the in-memory key, and re-unlocking loads persisted records from the live backend.
- **Honest Connection States**: Unconfigured builds display `Setup required` (`ConnectionBanner` -> `/settings/connectivity`); unreachable backends display `Disconnected` with retry controls; empty databases display genuine empty states.
- **Live E2E Harness**: `infra/scripts/run-live-e2e.sh` provisions an isolated SQLite database, runs `alembic upgrade head`, boots live FastAPI (`uvicorn nexus_core.main:app --app-dir src`), and executes the full Playwright suite against real persisted endpoints (verified live startup in CI `51818078728`).
