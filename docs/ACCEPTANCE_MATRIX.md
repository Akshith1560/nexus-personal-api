# NEXUS — Phase 8 Acceptance Matrix

**Release Candidate Branch**: `rc/phase8-live-one-ui-stabilization`  
**Base Commit**: `b06499ff126e1e8bb4fa547eb8581779907b31bf` (`hardening/live-one-ui-core-safety`)  
**Reconciled Branches**: `origin/hardening/live-one-ui-core-safety` (`b06499f`) + `origin/feat/priority-2-3-webhooks-redis-gateway` (`c773da8`); `main` (`59270fa`) untouched.  
**Authoritative Prior CI Baseline**: Nexus checks `51814216758` (Browser 3 pass / 6 fail), Lighthouse `51814216754` (Perf 70/100, CLS 0.4009).

| Gate / Criterion | Status | Evidence / Verification |
|---|---|---|
| Branch reconciliation into RC without modifying `main` | **PASS** | `rc/phase8-live-one-ui-stabilization` created from `b06499f` with `c773da8` cherry-picked cleanly; negative `Content-Length` rejection, AI readiness, and `SECURITY.md` preserved. |
| Backend core lint, format, strict mypy, tests (`verify.py`) | **PASS** | `89 passed in 9.39s`, `94%` coverage, `0` ruff errors, `61` files formatted, `0` mypy strict errors across `41` files. |
| Isolated SQLite Alembic migrations + live FastAPI smoke | **PASS** | `alembic upgrade head` (initial + webhook outbox migration) + `/health` + `/ready` + `POST /v1/hub/bookmarks` verified live on port 8011. |
| Shell script LF normalization (`.gitattributes`, `bash -n`) | **PASS** | Added `*.sh text eol=lf` in `.gitattributes`; `bash -n infra/scripts/verify-services.sh` and `infra/scripts/run-live-e2e.sh` pass. |
| Typed Hono Edge Gateway (`@nexus/gateway`) | **PASS** | `pnpm --filter @nexus/gateway typecheck` (0 errors) and `vitest run` (`6/6 passed`). |
| Console TypeScript & Next.js 16 production build | **PASS** | `tsc --noEmit` (0 errors), `next build --webpack` (`42/42` routes compiled & prerendered). |
| Genuine live-first production mode (no silent mock fallback) | **PASS** | Migrated `habits.tsx`, `expenses.tsx`, and `transfer.tsx` from static `env.ts` `base`/`demo` to live `useNexus().apiBase`; removed `sample()` and `demoSummary()`. |
| One UI WCAG AA/AAA semantic contrast tokens | **PASS (Code) / UNVERIFIED (CI Axe)** | Added `--active-bg`/`--active-fg` across all 3 themes (`light`, `dark`, `contrast`) × 4 accents (`cobalt`, `violet`, `emerald`, `graphite`), tightened `--warn` (`#92400e`), expanded `workspace.spec.ts` to test all 12 combinations without disabling Axe rules. Awaiting CI Chromium run. |
| Personal Hub App Router & live-backend E2E suite (`hub.spec.ts`) | **PASS (Code) / UNVERIFIED (CI Playwright)** | Rewrote `hub.spec.ts` for `<Link>` semantics across `320px`/`800px`/`1280px` covering bookmarks, trash/restore, notes/revisions, habits/90-day heatmap/archive, USD/JPY expenses, and JSON/CSV transfer; wired `.github/workflows/ci.yml` to run `infra/scripts/run-live-e2e.sh`. Awaiting CI Chromium run. |
| Lighthouse Performance (`>= 95`) & CLS (`<= 0.05`) recovery | **PASS (Code) / UNVERIFIED (CI Lighthouse)** | Replaced render-blocking Google Fonts `@import` with `next/font/google` (`adjustFontFallback: true`), locked `.art` to `240x240` with `contain: layout size style`, removed `@react-three/drei` `<Environment>` PMREM compilation, and made 3D `<Sculpture />` interaction-activated over an instant SVG facade. Awaiting CI Lighthouse run. |
| Docker Postgres + Redis `verify-services.sh` live execution | **BLOCKED (Sandbox)** | No Docker daemon in sandbox VM; `bash -n` verified, full live execution runs in GitHub Actions `core` job. |
| Production cloud deployment (Vercel / Render / Neon) | **BLOCKED (Credentials)** | No external deployment tokens in sandbox; requires user push & platform secrets. |
