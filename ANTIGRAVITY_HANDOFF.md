# Nexus Personal API · Antigravity handoff

**Checkpoint 2026-12-21 UTC · implementation 5a11647 · Personal Hub · handoff-v0.2.0**

Use [the GitHub repository](https://github.com/Akshith1560/nexus-personal-api) as the source of truth. Clone main for ongoing work. The [release](https://github.com/Akshith1560/nexus-personal-api/releases/tag/handoff-v0.2.0) freezes this checkpoint. Public read access is sufficient for the initial checkout. GitHub write access is separate.

## Start here

If the repo is already open, inspect git status before making changes. For a new workspace run these commands in a terminal with Git, Python 3.11+, uv, Node 22.13+ and pnpm 11.25.0. uv manages Python 3.13 for the API.

```sh
git clone https://github.com/Akshith1560/nexus-personal-api.git
cd nexus-personal-api
git status -sb
git log -3 --oneline
uv sync --project apps/core --locked
pnpm install --frozen-lockfile
python infra/scripts/verify.py
```

Alternatively open the repository in GitHub Codespaces, which runs [.devcontainer/post-create.sh](.devcontainer/post-create.sh). No cloud keys are needed. Open two terminals at the repository root.

| Terminal | Command | Check |
| --- | --- | --- |
| API | `uv run --project apps/core uvicorn nexus_core.main:app --app-dir apps/core/src --no-access-log --port 8000` | http://127.0.0.1:8000/docs and /ready |
| Console | `pnpm --filter @nexus/console dev` | http://localhost:5173 |

The console starts in demo mode. Its example keys and latency are simulated. To connect the two processes, use the [README](README.md#nexus-console) instructions. Set NEXT_PUBLIC_DEMO_MODE=false and NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 in apps/console/.env.local for local development, and CORS_ORIGINS=["http://localhost:5173"] in the root .env. Restart both. For cloud previews use the actual forwarded HTTPS origins. Keep signing and bootstrap keys server-side. Use a scoped key with hub:read and hub:write for the Hub. Never commit .env or a database.

## What changed and when

Dates follow the implementation commits in UTC. Use `git show --stat COMMIT` for exact files or `git log --date=iso-strict --format="%h %ad %s"` for the full timeline.

| Date | Commit | Work and approach |
| --- | --- | --- |
| 2026-12-20 | bb0e53c, 70ae359 | Bootstrapped the monorepo, Codespaces, FastAPI discovery, docs, request IDs and errors. |
| 2026-12-20 | 7668580 | Added SQLAlchemy async storage, 16 tables, one Alembic revision and cache adapters. Memory mode uses in-memory SQLite with example data. |
| 2026-12-20 | 9be8712 | Added scoped hashed keys, rotating refresh tokens, JWT sessions and audit events. |
| 2026-12-20 | 7ab8368 | Added profile, JSON résumé, status TTL, SVG badge and catalog privacy, filters and stats. |
| 2026-12-20 | 6db2cc4, af63360 | Used the newer frontend brief to choose Next.js 16, React 19 and pnpm over the initial Vite plan. Added responsive glass controls, lazy 3D, fallback art, Playwright, Axe and Lighthouse. |
| 2026-12-20 | e4d0ce8, 126b17c | Split readiness from liveness, limited logging, verified migration round trips, added .agents continuity. |
| 2026-12-21 | e01d7a4, 445dba4 | Authorized before replay, tested changed scopes and JWT rotation, generated and validated 21 OpenAPI operations on 15 paths. |
| 2026-12-21 | 1d1da98 | Added isolated PostgreSQL 16 and Redis 7 integration checks. |
| 2026-12-21 | 3cbe811 | Tested two concurrent refreshes, SQLite online recovery and PostgreSQL dump/restore. Pinned CI actions to Node 24-compatible revisions. |
| 2026-12-21 | 3fa4474 | Added private bookmarks, optional metadata, notes and atomic revisions. The console includes Hub permission presets, search, trash and note history. |
| 2026-12-21 | 5a11647 | Added daily and weekly habit targets and check-ins, streaks, 90-day heatmaps, ISO-currency monthly expenses, JSON/CSV exports and atomic JSON import. Reused existing tables. |

## Current verification

- Run `python infra/scripts/verify.py` for lint, formatting, strict type checks and core tests. This checkpoint passed 68 tests at 92% coverage.
- Run `bash infra/scripts/verify-services.sh` for disposable PostgreSQL and Redis checks. The 48 overlapping cases passed. Restore matched 112 synthetic records across all 16 tables.
- The production console build and nine browser tests passed. A separate local live-mode browser check exercised a temporary Hub key, reload and reconnection, revisions, habits and expense entry. JSON export included all six collections. Importing duplicates failed atomically. Importing one new expense changed the total from USD 12.05 to USD 24.10.
- The generated OpenAPI contract now covers 46 operations across 30 paths. Keep the existing schema revision. No real account data or production cloud services were used.

## Personal Hub implementation

The FastAPI modules live in apps/core/src/nexus_core/modules/hub. router.py handles bookmarks, note revisions and shared filtering. enrich.py implements optional public-page metadata reads. habits.py upserts one count per UTC date. expenses.py validates minor units and groups by currency. transfer.py preserves record IDs and requires all references to belong to the import bundle. Conflicts roll back all writes. Corresponding console views live in apps/console/src/app. Demo state resets on reload. File transfer requires a live connection and uses unencrypted files, so keep exports private.

The application is single-owner. Hub keys grant access to the same private collection. The 30-day rate measures target completion across tracked periods, Monday-start for weekly habits. A zero count clears that date. Currency totals never mix. CSV is for reporting and JSON is for import. The Hub export is not a system backup.

## Earlier verification and recovery

- `python infra/scripts/verify.py` passed lint, formatting, strict mypy and 47 tests with 92% statement coverage in Linux.
- `bash infra/scripts/verify-services.sh` passed 27 tests, including overlapping core cases, Redis expiration and schema checks. Requires Bash, local Docker, Python and uv. The test uses ephemeral loopback containers. pg_dump streams to pg_restore into a second disposable database. All 16 application tables matched, with 75 synthetic records in the captured run. The script removes the containers. No backup of a real account exists.
- [test_recovery.py](apps/core/tests/test_recovery.py) uses a barrier to submit the same refresh token twice. Expect 200 and 401. Reuse revokes the replacement session and leaves an independent session working. Clients should serialize refreshes. SQLite recovery copies an open database and verifies a private record survives in the copy after deletion in the source.
- For console checks, run `pnpm --filter @nexus/console typecheck`, `pnpm --filter @nexus/console build`, `pnpm --filter @nexus/console exec playwright install chromium` and `pnpm --filter @nexus/console test`. Compare [Actions](https://github.com/Akshith1560/nexus-personal-api/actions) to the checked-out SHA. Hosted workflows also run Lighthouse.
- Offline source recovery from the release assets is optional. Verify SHA256SUMS, then use `git clone nexus-personal-api.bundle nexus-recovered`. The ZIP contains tracked source without history. Dependency lockfiles are included. Installation still needs registry access or a populated cache.

## Where to continue

Read [architecture](.agents/ARCHITECTURE.md), [roadmap](.agents/ROADMAP_INFINITE.md), [original specification](CODEX_PROMPT.md) and [current API contract](packages/contracts/openapi.json). The orchestration roadmap's stage 1 is hardening. The next product milestone is phase 7, AI and system services. The original specification describes intended features, including ones still missing.

- Backend entry point is apps/core/src/nexus_core/main.py. Follow modules/catalog.py for scoped writes. Use middleware/idempotency.py for protected JSON POST and PUT. Replay and rate limiting remain per-process. The current schema head is 60652fff7a1c. Add a new migration for schema changes.
- Console entry point is apps/console/src/app/page.tsx. Preserve demo/live separation, keyboard and touch access, high contrast, reduced motion and WebGL fallback. [Dashboard screenshot](agent-docs/console.png).
- Hub bookmarks and notes are available in apps/core/src/nexus_core/modules/hub and apps/console/src/app/hub.tsx. AI routing, webhook delivery, system backup API, Hono gateway implementation and production deployment are pending. The restore drills only prove synthetic recovery. No public production URL is verified.
- Stay within the free, no-card constraint. Do not publish data, change DNS or production secrets, run live migrations or enable paid services without approval. Keep credentials and personal context out of this public repo.

## Prompt for the next Antigravity session

> Open Akshith1560/nexus-personal-api, read ANTIGRAVITY_HANDOFF.md and .agents/HANDOFF_STATE.md, check git status and latest Actions, and preserve existing changes. Begin phase 7 on a new branch. Start with the credential-free mock provider, scoped completion and SSE streaming, prompt versions, redacted usage accounting and a console flow. Use the original specification for API paths. Test authentication failures, stream cancellation, validation and output handling. Keep external providers and real outbound delivery disabled unless approved and free. Regenerate the contract from apps/core with uv run --locked export_contract.py. Run core, disposable service and browser checks. Update the UTC handoff, preserve the v0.2.0 checkpoint and keep deployment disabled.


## Checkpoint 2026-12-24 UTC · Phase 7 merged (59270fa) & Production-Readiness Hardening

- **Phase 7 merged on `main` (`59270fa`)**: Credential-free mock AI provider, scoped completion and SSE streaming (`/v1/ai/complete`, `/v1/ai/stream`), prompt template versioning (`/v1/prompts`), redacted usage accounting, and system telemetry/audit routes (`/v1/system/metrics`, `/v1/system/audit`).
- **Production-readiness hardening (`feat/production-readiness-hardening`)**:
  - **Fail-fast production config (`config.py`)**: `ENVIRONMENT=production` enforces non-memory `STORAGE_MODE`, explicit `JWT_SECRET`, and explicit non-wildcard `CORS_ORIGINS`.
  - **Edge & DoS protection (`main.py`)**: Right-to-left `TRUSTED_PROXY_HOPS` client IP extraction (resists `X-Forwarded-For` spoofing behind Render/Cloudflare), `MAX_REQUEST_BYTES` (`413 Content Too Large` RFC 9457 guard), `Permissions-Policy` header, and `duration_ms` structured JSON latency logging.
  - **Database pool tuning (`storage/sql.py`)**: Configurable `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, and `DB_POOL_RECYCLE` (default 5/10/300s) for managed serverless PostgreSQL (Neon/Render) without affecting SQLite.
  - **Deployment & autonomous maintenance**: Multi-stage non-root `apps/core/Dockerfile` + `.dockerignore`, zero-card `render.yaml` Blueprint (`/ready` health check), hardened `apps/console/vercel.json` headers, CI concurrency cancellation + `uv` caching, weekly grouped `.github/dependabot.yml`, and expanded `Makefile` targets (`verify`, `prod`, `export-contract`, `docker-build`).
  - **Verification**: `python3 infra/scripts/verify.py` passed `ruff check`, `ruff format --check`, strict `mypy src`, and **74 tests at 95% coverage**.

## PHASE 8 RELEASE CANDIDATE (`rc/phase8-live-one-ui-stabilization`)
- **Base**: `hardening/live-one-ui-core-safety` (`b06499ff126e1e8bb4fa547eb8581779907b31bf`) reconciled with `feat/priority-2-3-webhooks-redis-gateway` (`c773da8`).
- **Repairs**: Fixed CI `51814216758` (`hub.spec.ts` App Router navigation + live SQLite E2E harness, `workspace.spec.ts` WCAG AA/AAA `--active-bg`/`--active-fg` tokens across all 12 theme×accent combos) and CI `51814216754` (Lighthouse CLS & TBT recovery via `next/font/google`, zero-CLS 240×240 emblem container, interaction-activated 3D facade without `@react-three/drei` `<Environment>`).
- **Local Verified**: `verify.py` (89 passed, 94%), `@nexus/gateway` (6/6 passed), `@nexus/console` (typecheck + 42/42 routes built), live SQLite Alembic + FastAPI smoke.
- **Awaiting CI**: Playwright Chromium, Lighthouse CI, Docker Postgres/Redis `verify-services.sh`.


---

## Phase 8.1 Release Candidate Update (2026-12-25 UTC · `rc/phase8-live-one-ui-stabilization`)

- **Prior Checkpoint**: `adfe37cc3aff22e675106cc48ef1ec8c74005f8b` (`Nexus checks` `51818078728`, `Lighthouse` `51818078817` **PASS**).
- **Resolved CI Regressions**:
  1. Added `CACHE_NAMESPACE` key prefixing (`RedisCache` & `MemoryCache`) + per-test `conftest.py` isolation to eliminate shared-Redis HTTP 429 collisions in `verify-services.sh` while preserving production `120 rpm` atomic Lua limits.
  2. Added atomic optimistic-lock lease claiming in `apps/core/src/nexus_core/modules/webhooks/outbox.py` to prevent concurrent duplicate webhook deliveries.
  3. Fixed `apps/console/tests/hub.spec.ts` (`main` `h1` scoping + `800px` sidebar `"Hub"` link), added `AuthGate` + reload persistence E2E test, and expanded `workspace.spec.ts` across `320px`–`1280px` breakpoints.
  4. Expanded `apps/gateway/tests/gateway.test.ts` (`9/9 PASS`) and added `.lighthouseci` artifact upload in `.github/workflows/lighthouse.yml`.
- **Verified Locally**: `python3 infra/scripts/verify.py` (`92 passed`, `94%` coverage, `0` ruff/mypy), `@nexus/gateway` (`typecheck` + `9/9`), `@nexus/console` (`typecheck` + `42/42` build).
- **Awaiting CI**: Push `rc/phase8-live-one-ui-stabilization` to verify `verify-services.sh` (`55/55`), Playwright (`run-live-e2e.sh`), and Lighthouse artifact retention before merging into `main`.
