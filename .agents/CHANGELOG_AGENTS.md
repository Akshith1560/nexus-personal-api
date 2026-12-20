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
