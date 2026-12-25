# NEXUS Handoff State

- **Active Branch**: `rc/phase8-live-one-ui-stabilization`
- **Prior Verified Checkpoint**: `adfe37cc3aff22e675106cc48ef1ec8c74005f8b`
- **Authoritative Prior CI Runs**:
  - `Nexus checks` `51818078728`: unit `89/89 PASS` (`92%`), Postgres migrations `PASS`, Redis primitives `PASS`, Gateway `PASS`, Console build `42/42 PASS`, Live FastAPI `PASS`; `verify-services.sh` `41 PASS / 14 FAIL` (HTTP 429 shared Redis bucket); Playwright `5 PASS / 6 FAIL` (`hub.spec.ts` heading strict-mode + `800px` sidebar link).
  - `Lighthouse` `51818078817`: **PASS**.
- **Stable Main**: `59270fa` (untouched)
- **Phase 8.1 Verified Local Gates (2026-12-25)**:
  - `python3 infra/scripts/verify.py`: **PASS** (`92 passed`, `94%` coverage, `0` ruff/mypy issues)
  - `pnpm --filter @nexus/gateway typecheck && test`: **PASS** (`9/9 passed`)
  - `pnpm --filter @nexus/console typecheck && build`: **PASS** (`42/42` routes compiled)
- **Awaiting GitHub Actions CI Verification**:
  - Docker Postgres + Redis (`infra/scripts/verify-services.sh` with `CACHE_NAMESPACE` test isolation)
  - Playwright Chromium live-backend E2E (`infra/scripts/run-live-e2e.sh` with fixed `hub.spec.ts` & expanded `workspace.spec.ts`)
  - Lighthouse CI + `lighthouse-reports` artifact upload
