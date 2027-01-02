# Nexus Personal API · Antigravity handoff

**Checkpoint 2026-12-26 UTC · implementation f20adde · phases 7–10 · handoff-v0.3.0**

Use [the GitHub repository](https://github.com/Akshith1560/nexus-personal-api) as the source of truth. Clone main for ongoing work. The [release](https://github.com/Akshith1560/nexus-personal-api/releases/tag/handoff-v0.3.0) freezes this checkpoint. Public read access is sufficient for the initial checkout. GitHub write access is separate.

## Start here

If the repo is already open, inspect git status before making changes. For a new workspace run these commands in a terminal with Git, Python 3.11+, uv, Node 22.13+ and pnpm 11.25.0. uv manages Python 3.13 for the API.

```sh
git clone https://github.com/Akshith1560/nexus-personal-api.git
cd nexus-personal-api
git status -sb
git log -3 --oneline
uv sync --project apps/core --locked
pnpm install --frozen-lockfile
node infra/scripts/verify.mts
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
| 2026-12-26 | cba5ef4, 77be8eb | Integrated the independent GitHub changes in 59270fa. Retained slug-based prompts, runs and audit queries. Added bounded structured output, opt-in adapters, tool invocation, webhook delivery, metrics and backup. |
| 2026-12-26 | f556af9 | Added a Hono proxy for Node and Vercel. Core remains the credential and scope authority. |
| 2026-12-26 | e132b16 | Extended the Next.js Playground with metrics, Hub and AI requests, key presets and optional per-tab storage. |
| 2026-12-26 | f20adde | Added container definitions, Render configuration, checks, optional scheduled maintenance, live smoke probes and 65 Postman requests. |

The first local image built but failed to import Core because the workspace used owner-only modes. The final Dockerfiles give service accounts ownership of copied application files. CI now imports the app as the container user. Local builds behind a custom certificate authority can pass --secret id=ca,src=/etc/ssl/certs/ca-certificates.crt to docker build.

## Current verification

[GitHub checks](https://github.com/Akshith1560/nexus-personal-api/actions/runs/51922647579) passed on f20adde with 78 Core tests at 91% coverage, 48 overlapping PostgreSQL and Redis cases, 3 gateway tests and 10 console browser tests. The restore drill matched 16 tables and 163 synthetic records. The contract and Lighthouse workflows also passed. Smoke probes used a live local Core process for health, readiness, documentation, OpenAPI, badge, authenticated tool discovery and SSE. Provider adapters used simulated SSE responses.

Run make lint, make test and make smoke from the root. For an installed system Chromium set CHROMIUM_PATH to its executable. Run bash infra/scripts/verify-services.sh separately with Docker. Compare the exact checkout SHA with GitHub Actions. See [architecture](ARCHITECTURE.md) and [security](SECURITY.md).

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

Clone main or use the [verified checkpoint files](https://github.com/Akshith1560/nexus-personal-api/tree/handoff-packages/v0.3.0). In the package directory run `sha256sum -c SHA256SUMS` and `git clone nexus-personal-api.bundle nexus-personal-api`. Compare HEAD with COMMIT.txt.

1. Start Core, then run make gateway and make console separately. Set the live console URL to http://localhost:8787 for the gateway. Use a disposable scoped key. Verify an authenticated prompt and inspect /v1/ai/runs.
2. Next test the entire five-service Compose stack on a fresh volume and exercise browser-to-gateway authorization with synthetic data. Extend provider failure and retry coverage. Measure recovery time before any external rollout.
3. No production deployment, external provider requests or real webhook delivery were verified. Tokens are estimates, limits are process-local and the tool manifest requires a client transport. The security workflow runs separately on pull requests, weekly or manually.

## Prompt for the next Antigravity session

Read this file and SECURITY.md. Check git status and GitHub Actions for the current SHA. Preserve concurrent work. Keep mock AI and disposable data as defaults. Start with the five-service integration test above and record commands, outcomes and limitations in this file. Keep secrets and personal data out of Git.

## Portable verifier migration

Run `node infra/scripts/verify.mts` with Node.js 24 and uv. The TypeScript runner keeps tests isolated with a temporary SQLite database, memory storage and cache, and mock AI. Verified under Linux with Python 3.13.5. Ruff passed, 59 files were formatted correctly, mypy checked 41 files, and 84 tests passed with 91% coverage. Strict TypeScript checking passed for the runner. Python remains the runtime for the core service.
