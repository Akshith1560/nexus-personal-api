# Nexus Personal API
[Start here in Antigravity](ANTIGRAVITY_HANDOFF.md) · [GitHub handoff packages](https://github.com/Akshith1560/nexus-personal-api/releases/tag/handoff-v0.2.0)

Nexus brings a personal profile, notes, bookmarks, habits, spending and media collections under one API. The first release in development pairs a FastAPI core with a planned Hono gateway and React console.

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/Akshith1560/nexus-personal-api)

Open in Codespaces and run `make dev`. Visit port 8000 at /docs for Swagger, /scalar for Scalar or /redoc for ReDoc. GET / lists discovery links. GET /health checks process liveness. GET /ready checks database and cache access within a shared two-second timeout and returns 503 if either fails. Both responses disable caching. Keep access logs disabled when starting Uvicorn to avoid recording query strings.

Outside Codespaces use Python 3.13, uv, Node 22+, pnpm and Make. From the repository root run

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

The core includes request IDs, structured request logging, problem details, security headers, authentication and process-local IP and key limits. Profile, catalog and Personal Hub are available. AI and gateway work remain pending. See [the build plan](CODEX_PROMPT.md).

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

## Nexus console
<img src="agent-docs/console.png" alt="Nexus demo dashboard in dark mode with reduced motion" width="960">

[Deploy the console on Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAkshith1560%2Fnexus-personal-api&root-directory=apps%2Fconsole)

Use Node 22.13+ and pnpm 11.25.0. Run `pnpm install --frozen-lockfile` and `pnpm --filter @nexus/console dev`. Open port 5173. The default demo uses temporary browser state, simulated latency and nonfunctional example credentials.

For live data set NEXT_PUBLIC_DEMO_MODE=false and NEXT_PUBLIC_API_URL to the HTTPS core origin in apps/console/.env.local before building. Allow the exact console origin in the core CORS_ORIGINS array. Restart both services. Never put a secret in a NEXT_PUBLIC variable. Use Settings to enter a scoped key for presence updates. Admin access is required to load, create or revoke API keys. The catalog displays the first 100 public items.

Run the following from apps/console for browser checks in demo mode.

```sh
pnpm exec playwright install chromium
pnpm typecheck
pnpm build
pnpm test
```

### Public API

GET /v1/profile supports conditional requests via ETag. GET /v1/profile/resume returns a resume document. GET /v1/profile/status and /v1/profile/badge.svg expose current presence. PATCH /v1/profile and PUT /v1/profile/status require profile:write.

GET /v1/catalog supports domain, status, min_rating, tag, q and cursor filters. GET /v1/catalog/stats includes only public items. Use catalog:write to create, edit and soft-delete items or read private ones. Completion events are queued for subscribed hooks. Delivery is pending.

### Portable core checks

From the repository root on Linux or Windows PowerShell, run `python infra/scripts/verify.py` with Python 3.11+ and uv installed. The script uses the locked project environment. Its tests run in memory and on temporary SQLite files, including a migration round trip. No hosted credentials are needed. See [.agents/HANDOFF_STATE.md](.agents/HANDOFF_STATE.md) for release status.

### API contract and safe retries

[OpenAPI 3.1](packages/contracts/openapi.json) is generated from the same application that serves /openapi.json. From apps/core run `uv run --locked export_contract.py` after intentional route changes, then run the portable checks. CI validates the document and fails if it differs from the runtime schema. The minimal YAML file is a health example.

Hub POST routes, POST /v1/catalog and PUT /v1/profile/status accept an optional Idempotency-Key header of 1–255 nonblank characters. Use one fresh key per intended write. Retrying the same URL with the same body bytes under the same authorized actor returns the original JSON and X-Idempotent-Replay set to true. A changed valid body or a concurrent request with that key returns 409. Authorization, request IDs, CORS and rate limits are evaluated on every request. Refreshing a JWT retains its issuing actor. Use distinct keys across applications sharing an actor.

The replay cache holds at most 1,024 results in a single process for up to 24 hours. Eviction, service restarts and different workers can allow repeated writes. Credential endpoints never cache responses.

For integration checks on Linux or WSL with local Docker, Bash, Python and uv, run `bash infra/scripts/verify-services.sh`. This starts disposable PostgreSQL 16 and Redis 7 containers bound to random loopback ports. It checks TTL expiry, migrates the temporary database, checks schema consistency and runs the auth, replay, catalog and profile suites. The script replaces inherited service URLs and removes its containers and volumes on exit.

### Personal Hub

Open **Hub** to try bookmarks and notes in the temporary demo. For live mode, use **API keys → Read and edit Hub** with an administrator credential and replace it in Settings with the generated scoped key. The Hub is a single private collection shared by authorized keys. Reads require `hub:read` and changes require `hub:write`. A read-only preset is also available.

- Save, edit, favorite, mark read and move bookmarks to Trash. Restore them from the Trash filter. URL metadata fetching is optional and off by default. Enabling it contacts the destination from the API server. The fetch rejects redirects, non-public destinations, credentials and nonstandard ports. It reads up to 128 KiB of HTML with a three-second network timeout.
- Pin notes and view earlier Markdown bodies in History. Each update stores the preceding body and increments the version in the same transaction. Deleting a note hides its history.
- The UI searches loaded entries. Load more to extend the search. API clients can use title search, tag and state filters and cursor pagination at `/v1/hub/bookmarks` and `/v1/hub/notes`.
- Habits support daily and Monday-start weekly targets. A check-in replaces that UTC date’s count. Set zero to clear progress. The streak counts completed periods and stays active through an unfinished current period. The completion rate covers periods intersecting the most recent 30 days from the earliest of creation or a backfilled log. Changing targets recalculates history. The API accepts past dates, while the console edits today.
- Expenses store positive integer minor units, with independent monthly totals per ISO currency. Enter major units in the console, for example 12.05 USD for 1205 cents. The daily average divides by all calendar days in the chosen UTC month. Month-over-month changes are signed differences in minor units, with no currency conversion.

### Transfer private Hub records

In live mode, open **Hub → Transfer**. The JSON download contains non-deleted bookmarks, notes, revisions, habits, check-ins and expenses. Deleted parents and their history are excluded. The download is unencrypted, so store it privately. CSV is a reporting format with one collection name and one JSON record per row.

To move records into an empty Hub, connect to the destination and choose **Import JSON**. The destination needs write permission. Existing IDs and note slugs are preserved. Conflicts cancel the entire transaction. This is an insert-only transfer. It does not replace existing data or include authentication, profile, catalog or system records.

For API use, GET `/v1/hub/export?format=json` with read permission and POST just the returned `data` object to `/v1/hub/import` with write permission. Include an Idempotency-Key when retrying the same import. The console accepts either the raw bundle or the response envelope.
