# Nexus Personal API • Profile D

The Next.js 16 console in apps/console renders demo state by default. A live build sends requests from the browser to the configured FastAPI origin. The origin must allow the console origin. Only public settings belong in the client bundle. An entered key stays in memory unless the user chooses sessionStorage. The public catalog shows at most 100 items.

The Python 3.13 core routes auth, profile and catalog through FastAPI. API keys are hashed. Refresh rotation writes a replacement in the same transaction. Profile and catalog writes require scopes. Auth responses bypass replay. A protected maintenance tick drains queued deliveries when enabled. Use the idempotent route decorator for authorized JSON POST and PUT mutations. It runs after writer dependencies and caches only endpoint results.

SQLAlchemy uses serialized in-memory SQLite with seeds or migrated SQLite/PostgreSQL. Alembic head 60652fff7a1c owns 16 application tables. Never rewrite applied revisions. Redis is optional. The rate limiter and replay cache remain local to one process. Do not assume cross-worker enforcement.

The liveness route is independent of storage. Readiness checks the profile table and cache within two seconds. A cache miss is healthy. Only request correlation, method and outcome should reach application logs. Disable proxy query logging before hosting.

GitHub Actions builds and tests the core and console. Vercel and Render are intended targets. No deployment was verified. The Hono gateway is a manifest only. packages/contracts/openapi.json is the generated runtime contract. The core suite validates OpenAPI 3.1 and checks parity.

## Hub data boundary

The Hub is a single-owner workspace. Its six portable tables are bookmarks, notes, note revisions, habits, habit logs and expenses. Active parent rows determine which revisions and logs are included. JSON import is insert-only and uses one transaction. Exports omit authentication, profile, catalog and operational tables. A restore drill is separate from Hub transfer. Habit days and expense month boundaries use UTC. Money is stored as integer minor units and currencies are reported independently.
See [the integrated request flow](../ARCHITECTURE.md) for the Hono gateway, AI and system routes.
