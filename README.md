# Nexus Personal API

Nexus brings a personal profile, notes, bookmarks, habits, spending and media collections under one API. The first release in development pairs a FastAPI core with a planned Hono gateway and React console.

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/Akshith1560/nexus-personal-api)

Open in Codespaces and run `make dev`. Visit port 8000 at /docs for Swagger, /scalar for Scalar or /redoc for ReDoc. GET / lists discovery links. GET /health and /ready check the running process.

Outside Codespaces use Python 3.13, uv, Node 22+, npm and Make. From the repository root run

```sh
bash .devcontainer/post-create.sh
make lint
make test
make dev
```

The bootstrap preserves an existing .env. RATE_LIMIT_RPM defaults to 120 per client IP.

## Storage

By default the process creates an in-memory SQLite database with sample profile, status and catalog records. Restarting clears it. To keep data, run the following from the repository root in one shell.

```sh
export STORAGE_MODE=sqlite
export DATABASE_URL="sqlite+aiosqlite:///$PWD/nexus.db"
make migrate
make dev
```

For PostgreSQL use STORAGE_MODE=postgres and a postgresql+asyncpg:// URL with TLS enabled. Run migrations before startup. Persistent databases start empty. CACHE_MODE=redis requires REDIS_URL. Use rediss:// for hosted Redis. PostgreSQL and Redis integration testing is pending.

## Development status

The core provides request IDs, JSON request logs, problem details, security headers and rate limits. Limits and idempotency replay remain process-local regardless of the cache setting. Replay is tested on a test-only route. Keep the server private while authentication is under development.

The 16-table schema, async repository and TTL cache adapters are available to the core. Domain routes, gateway and console are pending. See [the build plan](CODEX_PROMPT.md) for the full roadmap.
