# Nexus architecture

See the [request diagram](README.md#integrated-workspace). The deployment unit is a single-owner FastAPI application. Core serves the whole OpenAPI contract and interactive documentation. Next.js can use it directly or through Hono.

## Request flow

1. Hono validates the configured origin and credential syntax, limits requests per instance, strips untrusted forwarding headers, and forwards the original authorization to Core. GET and HEAD may retry one transport failure. Writes get one attempt. Public reads use Core ETags and require revalidation. Private responses disable storage.
2. Core checks authorization, expiry, revocation and scopes before replaying eligible writes. The gateway holds no copy of the key database. Core sees a proxy peer when deployed behind Hono, so its IP limit can affect multiple users together.
3. SQLAlchemy accesses the in-memory, SQLite or PostgreSQL store. Redis is optional. Run migrations with the deployment database URL. A synthetic PostgreSQL dump and restore check lives in infra/scripts/verify-services.sh.
4. AI requests resolve a versioned prompt or direct text. Structured output supports a bounded subset of JSON Schema. Streaming relays token, done and error events. Usage counts are estimates. Metrics include process-local latency samples and database counts.
5. Event subscriptions enqueue delivery records. A signed maintenance request claims up to ten eligible records. The worker allows an initial attempt and three retries with delays of 30, 60 and 120 seconds, subject to tick frequency. Consumers must deduplicate delivery IDs. The hourly workflow is optional.
6. The agent manifest supplies callable schemas. The invoker validates each operation and its required domain scope. Clients supply the MCP transport.

## Verification

Use Python 3.13, uv and the repository pnpm version. Install with pnpm install --frozen-lockfile and install Chromium with pnpm --filter @nexus/console exec playwright install chromium. Run make lint, make test and make smoke. Regenerate contracts with cd apps/core && uv run --locked export_contract.py, then make export-postman from the root. Review diffs before committing.
