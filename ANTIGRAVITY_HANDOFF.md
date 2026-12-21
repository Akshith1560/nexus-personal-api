# Nexus Personal API · Antigravity handoff

**Checkpoint 2026-12-21 UTC · implementation 3fa4474 · Personal Hub**

Use [the GitHub repository](https://github.com/Akshith1560/nexus-personal-api) as the source of truth. Clone main for ongoing work. The [release](https://github.com/Akshith1560/nexus-personal-api/releases/tag/handoff-v0.1.0) is the earlier pre-Hub snapshot. Public read access is sufficient for the initial checkout. GitHub write access is separate.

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

## Current verification

The core suite passed 64 tests at 91% coverage. The disposable PostgreSQL and Redis run passed 44 overlapping tests and restored 16 tables with 91 synthetic rows. The production console build and seven Playwright tests passed. A separate live local browser check exercised a scoped Hub key, favorite and note edits, reload, reconnection and revision history. No external metadata service or production database was required.

## Earlier verification and recovery

- `python infra/scripts/verify.py` passed lint, formatting, strict mypy and 47 tests with 92% statement coverage in Linux.
- `bash infra/scripts/verify-services.sh` passed 27 tests, including overlapping core cases, Redis expiration and schema checks. Requires Bash, local Docker, Python and uv. The test uses ephemeral loopback containers. pg_dump streams to pg_restore into a second disposable database. All 16 application tables matched, with 75 synthetic records in the captured run. The script removes the containers. No backup of a real account exists.
- [test_recovery.py](apps/core/tests/test_recovery.py) uses a barrier to submit the same refresh token twice. Expect 200 and 401. Reuse revokes the replacement session and leaves an independent session working. Clients should serialize refreshes. SQLite recovery copies an open database and verifies a private record survives in the copy after deletion in the source.
- For console checks, run `pnpm --filter @nexus/console typecheck`, `pnpm --filter @nexus/console build`, `pnpm --filter @nexus/console exec playwright install chromium` and `pnpm --filter @nexus/console test`. Compare [Actions](https://github.com/Akshith1560/nexus-personal-api/actions) to the checked-out SHA. Hosted workflows also run Lighthouse.
- Offline source recovery from the release assets is optional. Verify SHA256SUMS, then use `git clone nexus-personal-api.bundle nexus-recovered`. The ZIP contains tracked source without history. Dependency lockfiles are included. Installation still needs registry access or a populated cache.

## Where to continue

Read [architecture](.agents/ARCHITECTURE.md), [roadmap](.agents/ROADMAP_INFINITE.md), [original specification](CODEX_PROMPT.md) and [current API contract](packages/contracts/openapi.json). The orchestration roadmap's stage 1 is hardening. The original product plan's next module is phase 6, Personal Hub. The original specification describes intended features, including ones still missing.

- Backend entry point is apps/core/src/nexus_core/main.py. Follow modules/catalog.py for scoped writes. Use middleware/idempotency.py for protected JSON POST and PUT. Replay and rate limiting remain per-process. The current schema head is 60652fff7a1c. Add a new migration for schema changes.
- Console entry point is apps/console/src/app/page.tsx. Preserve demo/live separation, keyboard and touch access, high contrast, reduced motion and WebGL fallback. [Dashboard screenshot](agent-docs/console.png).
- Hub bookmarks and notes are available in apps/core/src/nexus_core/modules/hub and apps/console/src/app/hub.tsx. Habits, expenses and bulk transfer are pending. AI routing, webhook delivery, system backup API, Hono gateway implementation and production deployment are pending. The restore drills only prove synthetic recovery. No public production URL is verified.
- Stay within the free, no-card constraint. Do not publish data, change DNS or production secrets, run live migrations or enable paid services without approval. Keep credentials and personal context out of this public repo.

## Prompt for the next Antigravity session

> Open Akshith1560/nexus-personal-api, read ANTIGRAVITY_HANDOFF.md and .agents/HANDOFF_STATE.md, check git status and latest Actions, and preserve existing changes. Continue phase 6 with habits. Use the existing habits and habit_logs tables and hub:read and hub:write scopes. Implement daily and weekly targets, idempotent check-ins by UTC date, streaks, 30-day completion and a 90-day heatmap. Include demo and live console controls, API tests and mobile browser checks. Then tackle integer expenses and atomic bulk transfer. Regenerate the contract from apps/core with uv run --locked export_contract.py. Run core, disposable service and browser checks. Record UTC dates, changes and evidence here. Keep deployments disabled.
