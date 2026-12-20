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

The core includes request IDs, structured request logging, problem details, security headers, authentication and process-local IP and key limits. The gateway, console and domain routes are pending. See [the build plan](CODEX_PROMPT.md).

## Authentication

Without MASTER_API_KEY the service starts with bootstrap access disabled. For a development session, run these commands in a private shell before starting the server.

```sh
export MASTER_API_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(48))')"
export JWT_SECRET="$(python -c 'import secrets; print(secrets.token_urlsafe(48))')"
make dev
```

Use independent random secrets of at least 32 characters. Persist them in your host's secret manager for deployments. If JWT_SECRET is omitted, restarting the process invalidates access JWTs. Restrict CORS_ORIGINS to a JSON array of trusted origins.

In /docs, authorize with X-API-Key using the master key. Send only one authentication method at a time.

| Route under /v1/auth | Use |
| --- | --- |
| POST /keys | Create a scoped key with a body such as `{"name":"reader","scopes":["hub:read"]}`. Save the returned key immediately. |
| GET /keys | List key metadata with limit, cursor, q and sort. |
| DELETE /keys/{id} | Disable a key and access through its sessions. |
| POST /token | Exchange the master key or an admin:* key for a 15-minute JWT and seven-day refresh token. |
| POST /refresh | Send the refresh_token field as JSON. Replace both tokens after rotation. |
| POST /revoke | Send the refresh_token field to end the session. |

Key management requires admin:* permission. Rotation invalidates the previous access JWT immediately. Reusing a consumed refresh token revokes its entire family. Auth responses bypass idempotency caching and carry Cache-Control: no-store. Avoid retrying refresh requests automatically.
