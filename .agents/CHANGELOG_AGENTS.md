# Agent changelog

## Baseline af63360

GitHub Actions verified the core and console. Lighthouse ran three times against one locally served URL. No public deployment inferred.

## e4d0ce8 • Phase 1

- apps/core/src/nexus_core/main.py and apps/core/src/nexus_core/storage/sql.py separate bounded dependency checks from liveness and withhold exception payloads.
- Makefile disables development access logs. README.md documents probes and portable verification.
- apps/core/tests/test_core.py exercises failure, recovery and error redaction. apps/core/tests/test_migrations.py checks one head and upgrade, downgrade and upgrade on a temporary file.
- infra/scripts/verify.py and .github/workflows/ci.yml unify locked lint, format, mypy and test runs.
- make lint and make test passed. python infra/scripts/verify.py passed 32 tests at 92% coverage. Temporary SQLite alembic check reported no drift. Local curl probes returned success without the query canary appearing in server logs.

## Continuity bootstrap

.agents/ARCHITECTURE.md maps runtime dependencies. .agents/CAPABILITY_MATRIX.md records project tooling. .agents/ROADMAP_INFINITE.md ranks work and approvals. .agents/HANDOFF_STATE.md captures release evidence. .agents/skills/nexus-verify/SKILL.md records the verification procedure. This changelog links decisions to commits.

## e01d7a4 • Replay authorization and contract parity

- apps/core/src/nexus_core/main.py, middleware/idempotency.py and modules/{catalog,profile}.py authorize before checking replay state. The cache uses actor identity and leaves request-specific headers to middleware.
- apps/core/tests/test_core.py and tests/test_replay.py cover authorization changes, concurrency, retries and actor isolation. Seven regression cases failed on the previous implementation.
- apps/core/src/nexus_core/contract.py, apps/core/export_contract.py and apps/core/tests/test_contract.py generate and validate packages/contracts/openapi.json. apps/core/pyproject.toml and apps/core/uv.lock pin validation tooling.
- README.md and packages/contracts/openapi-base.yaml identify the canonical document. Architecture, roadmap and handoff now reflect the new baseline.
- python infra/scripts/verify.py passed 45 tests at 92% coverage. A temporary migrated SQLite database passed the initial nine replay and two contract cases. No production settings or hosted data changed.

## Service parity follow-up

Hosted checks passed on 445dba4. All 13 contract and replay tests also passed on migrated SQLite. Added infra/scripts/verify-services.sh to the core job in .github/workflows/ci.yml and documented the procedure in README.md. Running bash infra/scripts/verify-services.sh locally passed Redis expiry, PostgreSQL Alembic upgrade and schema check, and 25 integration cases. These overlap the main suite. The script uses isolated local containers. No cloud data or account access is needed.

## 2026-12-21 UTC • Recovery and Antigravity handoff

3cbe811 added apps/core/tests/test_recovery.py and extended infra/scripts/verify-services.sh. The CI and Lighthouse workflows now pin Node 24-compatible actions. python infra/scripts/verify.py passed 47 tests at 92% coverage. bash infra/scripts/verify-services.sh passed 27 cases and matched 16 PostgreSQL tables with 75 synthetic rows. README.md and .agents/HANDOFF_STATE.md point to ANTIGRAVITY_HANDOFF.md for reproduction and continuation.

## 2026-12-21 UTC • 3fa4474

Added the Hub router and enrichment adapter to apps/core, Hub console view and permission presets to apps/console, and updated the contract and integration scripts. Verified with python infra/scripts/verify.py (64 tests, 91%), bash infra/scripts/verify-services.sh (44 tests, 91 restored records), console typecheck/build and pnpm test (7 browser tests). Live local API and console reconnect verified. See ANTIGRAVITY_HANDOFF.md for next work.

## 2026-12-21 UTC • 5a11647 • Personal Hub

Added habits.py, expenses.py and transfer.py under apps/core/src/nexus_core/modules/hub. Wired the routers in main.py and adjusted shared listing in router.py. Updated pyproject.toml and uv.lock for ISO 4217, tests/test_hub.py and packages/contracts/openapi.json. Added habits.tsx, expenses.tsx and transfer.tsx in apps/console/src/app with Hub navigation, styles and browser tests.

python infra/scripts/verify.py passed 68 cases at 92% coverage. bash infra/scripts/verify-services.sh passed 48 cases and restored 112 records. In apps/console, pnpm typecheck, pnpm build and CHROMIUM_PATH=/usr/bin/chromium pnpm test passed with nine browser cases. A separate in-memory browser run confirmed private data transfer, conflict handling and updated totals. README.md, ANTIGRAVITY_HANDOFF.md and .agents document the decisions and next work.

## 2026-12-26 · v0.3.0

Merged 59270fa with the AI and automation branch. Added Hono, console metrics and completions, Compose, hosting definitions, CI, smoke and Postman export. See [verification and commits](../ANTIGRAVITY_HANDOFF.md).
