# Codex Master Build Prompt — Nexus Personal Super-API (100% Cloud-Native)

> **How to use this prompt:** Copy everything below the line and paste it directly into Codex (or save it as `CODEX_PROMPT.md` in a new GitHub repository and instruct Codex: *"Read `CODEX_PROMPT.md` and execute Phases 1 through 10 in strict order, verifying every gate before proceeding."*).

---

## SYSTEM DIRECTIVE & ROLE

You are a **Principal Cloud Systems Architect, Staff Backend Engineer, and DevOps Automation Specialist**. Your mission is to design, implement, test, document, and prepare for zero-touch cloud deployment a complete, production-grade, futuristic **Personal Super-API Platform** named **Nexus Personal API** (`nexus-personal-api`).

This platform must be **100% cloud-native and GitHub-first**: anyone must be able to open the repository in **GitHub Codespaces** (on a laptop, tablet, or browser) and run the entire stack with zero local machine dependencies, and deploy it seamlessly to free-tier cloud infrastructure (**Vercel + Render + Neon Serverless PostgreSQL + Upstash Serverless Redis**).

### Non-Negotiable Engineering Rules

1. **Zero Stubs or Placeholders:** Never leave `TODO`, `pass`, `NotImplementedError`, or mock-only routes where real logic is specified. Every endpoint must be fully implemented, validated, and tested.
2. **Zero-Config Instant Boot:** The entire project MUST boot cleanly with zero external credentials by defaulting to `STORAGE_MODE=memory`, `CACHE_MODE=memory`, and `AI_PROVIDER=mock`, while seamlessly upgrading to SQLite, Neon PostgreSQL, Upstash Redis, and real LLM providers purely via environment variables.
3. **Strict Phase Gating:** Execute the build in the exact 10 phases defined below. After each phase, run its verification commands and fix every lint, type, or test failure before advancing.
4. **No Hardcoded Secrets:** Every secret, API key, JWT signing key, database URL, and webhook secret must be read from validated environment configuration with a documented `.env.example`.
5. **Security by Default:** Hash all stored API keys (SHA-256), enforce constant-time secret comparisons, validate all payloads strictly, emit RFC 9457 error responses, and apply rate limits and security headers on every route.

---

## 1. ARCHITECTURE & DUAL-STACK CLOUD MONOREPO

Build a **dual-stack cloud monorepo** that gives the user the best of both ecosystems while sharing one unified OpenAPI contract and one PostgreSQL database schema:

| Service / Package | Path | Runtime & Framework | Cloud Host (Free Tier) | Primary Responsibility |
| :--- | :--- | :--- | :--- | :--- |
| **Edge Gateway** | `apps/gateway` | Node.js 22+ / TypeScript / **Hono** + Zod | **Vercel** (Serverless / Edge) | Public edge entry, rate limiting, JWT/API-key auth, `/v1/profile`, `/v1/catalog`, unified Scalar OpenAPI portal, reverse proxy to Core |
| **Core & AI Engine** | `apps/core` | Python 3.13 / **FastAPI** + Pydantic v2 | **Render** (Web Service) | `/v1/hub`, `/v1/ai` (LLM router, streaming, prompt vault, webhooks, MCP tools), `/v1/system`, background tasks, Swagger/ReDoc |
| **Control Console** | `apps/console` | React 19 + TypeScript + Tailwind CSS (Vite) | **Vercel** (Static / SPA) | Minimal glassmorphic mobile-ready API control center: live health, API key manager, interactive endpoint tester, live status toggle |
| **Shared Contracts** | `packages/contracts` | OpenAPI 3.1 YAML/JSON + JSON Schemas | GitHub Monorepo | Canonical schemas, error envelopes, enum definitions, and contract parity tests |

### Standalone Single-Service Mode

Both `apps/core` (FastAPI) and `apps/gateway` (Hono) must ALSO work independently:

- Running **`apps/core` alone** exposes all five modules (`/v1/profile`, `/v1/hub`, `/v1/ai`, `/v1/catalog`, `/v1/system`) so the user can deploy just Python on Render if they ever want a single-service deployment.
- Running **`apps/gateway` + `apps/core` together** routes public edge reads (`/v1/profile`, `/v1/catalog`) at the Vercel edge and proxies `/v1/hub`, `/v1/ai`, and `/v1/system` to `CORE_API_URL` with forwarded request IDs and validated auth context.

### Required Monorepo File Tree

Create this exact structure (clean, modular, zero clutter):

```text
nexus-personal-api/
  .devcontainer/
    devcontainer.json
    post-create.sh
  .github/
    workflows/
      ci.yml
      contract-check.yml
      deploy-preview.yml
      security.yml
    ISSUE_TEMPLATE/
      feature_request.md
      bug_report.md
  apps/
    core/
      pyproject.toml
      Dockerfile
      alembic.ini
      alembic/
        env.py
        versions/
      src/nexus_core/
        main.py
        config.py
        logging.py
        middleware/
          request_id.py
          rate_limit.py
          idempotency.py
          security_headers.py
          error_handler.py
        auth/
          models.py
          security.py
          dependencies.py
          router.py
        storage/
          base.py
          memory.py
          sql.py
          models.py
          factory.py
          seed.py
        cache/
          base.py
          memory.py
          redis.py
          factory.py
        modules/
          profile/
            schemas.py
            service.py
            badge.py
            router.py
          hub/
            schemas.py
            service.py
            router.py
          ai/
            schemas.py
            providers.py
            prompts.py
            webhooks.py
            mcp.py
            router.py
          catalog/
            schemas.py
            service.py
            router.py
          system/
            schemas.py
            service.py
            router.py
      tests/
        conftest.py
        test_auth.py
        test_profile.py
        test_hub.py
        test_ai.py
        test_catalog.py
        test_system.py
        test_storage_parity.py
    gateway/
      package.json
      tsconfig.json
      vercel.json
      src/
        index.ts
        config.ts
        middleware/
          requestId.ts
          auth.ts
          rateLimit.ts
          securityHeaders.ts
          errorHandler.ts
        routes/
          health.ts
          docs.ts
          profile.ts
          catalog.ts
          proxy.ts
        storage/
          client.ts
      tests/
        gateway.test.ts
    console/
      package.json
      tsconfig.json
      vite.config.ts
      index.html
      src/
        App.tsx
        main.tsx
        index.css
        api/client.ts
        components/
          HealthPanel.tsx
          StatusToggle.tsx
          ApiKeyManager.tsx
          EndpointPlayground.tsx
  packages/
    contracts/
      openapi-base.yaml
      schemas/
        envelope.schema.json
        problem-details.schema.json
  infra/
    render.yaml
    docker-compose.yml
    scripts/
      export-postman.py
      smoke-test.sh
  .env.example
  .gitignore
  Makefile
  README.md
  ARCHITECTURE.md
  SECURITY.md
```

---

## 2. SWAPPABLE 3-TIER STORAGE & CACHE ARCHITECTURE

Implement a strict **Repository Pattern** so business logic never depends on a specific database driver.

### Storage Modes (`STORAGE_MODE`)

| Mode | Trigger Env Var | Implementation | Use Case |
| :--- | :--- | :--- | :--- |
| **`memory`** (Default) | `STORAGE_MODE=memory` | Thread-safe async in-memory store preloaded from `seed.py` with optional JSON snapshot persistence (`MEMORY_SNAPSHOT_PATH`) | Zero-setup instant boot, unit tests, ephemeral previews |
| **`sqlite`** | `STORAGE_MODE=sqlite` + `DATABASE_URL=sqlite+aiosqlite:///./nexus.db` | Async SQLAlchemy 2.0 + SQLite with WAL mode enabled | GitHub Codespaces & local persistent dev |
| **`postgres`** | `STORAGE_MODE=postgres` + `DATABASE_URL=postgresql+asyncpg://...` | Async SQLAlchemy 2.0 + Neon Serverless PostgreSQL (`ssl=require`, pooled connections, Alembic migrations) | Production cloud deployment |

### Cache & Queue Modes (`CACHE_MODE`)

- **`memory`** (Default): Async TTL dictionary with sliding-window counters for rate limiting, ETag caching, and idempotency key replay.
- **`redis`**: Upstash Serverless Redis (via `REDIS_URL` / REST or TLS URL) for distributed multi-region rate limiting, response caching, and idempotency keys.

### Canonical Database Schema (Alembic + SQLAlchemy 2.0 Async)

Create normalized tables with UUIDv7/UUIDv4 primary keys, `created_at` (UTC ISO-8601), `updated_at` (UTC ISO-8601), and `deleted_at` (nullable UTC timestamp for soft deletes):

1. **`api_keys`**: `id`, `name`, `key_prefix` (indexed, e.g. `napi_live_a1b2`), `key_hash` (unique SHA-256), `scopes` (JSON array), `rate_limit_rpm` (int), `last_used_at`, `expires_at`, `revoked_at`, `created_at`.
2. **`refresh_tokens`**: `id`, `token_hash` (unique SHA-256), `subject`, `scopes` (JSON array), `expires_at`, `revoked_at`, `created_at`.
3. **`profile_config`**: `id` (singleton key `default`), `display_name`, `headline`, `bio`, `location`, `avatar_url`, `links` (JSON), `skills` (JSON), `projects` (JSON), `resume_json` (JSON Resume v1 schema), `updated_at`.
4. **`live_status`**: `id` (singleton key `current`), `state` (`coding | building | gaming | listening | away | offline`), `message`, `activity_meta` (JSON), `expires_at`, `updated_at`.
5. **`bookmarks`**: `id`, `url`, `title`, `description`, `favicon_url`, `tags` (JSON array), `is_read` (bool), `is_favorite` (bool), `created_at`, `updated_at`, `deleted_at`.
6. **`notes`**: `id`, `slug` (unique), `title`, `content_md` (text), `tags` (JSON array), `is_pinned` (bool), `version` (int), `created_at`, `updated_at`, `deleted_at`.
7. **`note_revisions`**: `id`, `note_id` (FK -> `notes.id`), `version`, `content_md`, `created_at`.
8. **`habits`**: `id`, `name`, `description`, `cadence` (`daily | weekly`), `target_per_period` (int), `color`, `is_archived` (bool), `created_at`, `updated_at`, `deleted_at`.
9. **`habit_logs`**: `id`, `habit_id` (FK -> `habits.id`), `logged_date` (YYYY-MM-DD), `count` (int), `note`, `created_at` (unique constraint on `habit_id + logged_date`).
10. **`expenses`**: `id`, `amount_minor` (integer minor units, e.g. paise/cents—never floats), `currency` (3-letter ISO-4217), `category`, `merchant`, `note`, `spent_at` (UTC), `tags` (JSON array), `created_at`, `updated_at`, `deleted_at`.
11. **`prompt_templates`**: `id`, `slug` (unique), `name`, `description`, `system_prompt`, `user_template`, `variables` (JSON array), `default_model`, `temperature`, `version`, `created_at`, `updated_at`, `deleted_at`.
12. **`ai_runs`**: `id`, `template_slug` (nullable), `provider`, `model`, `input_tokens`, `output_tokens`, `latency_ms`, `status`, `created_at`.
13. **`webhooks`**: `id`, `name`, `target_url`, `secret_hash`, `events` (JSON array), `is_active` (bool), `created_at`, `updated_at`.
14. **`webhook_deliveries`**: `id`, `webhook_id` (FK), `event_type`, `payload` (JSON), `status_code`, `attempts`, `next_retry_at`, `delivered_at`, `created_at`.
15. **`catalog_items`**: `id`, `domain` (`games | anime | movies | books | music | custom`), `title`, `external_id`, `cover_url`, `status` (`planned | active | completed | paused | dropped`), `rating` (1–10 nullable), `progress_current` (int), `progress_total` (int nullable), `tags` (JSON array), `review_md`, `is_public` (bool, default true), `created_at`, `updated_at`, `deleted_at`.
16. **`audit_logs`**: `id`, `actor_type` (`api_key | jwt | system`), `actor_id`, `action`, `resource_type`, `resource_id`, `request_id`, `ip_address`, `metadata` (JSON), `created_at`.

---

## 3. STANDARDIZED API CONTRACTS, AUTH & SECURITY

### Global Conventions

- **Base Prefix:** All domain routes live under `/v1/...`. Root `/` returns a lightweight service discovery JSON pointing to `/health`, `/docs`, `/scalar`, and `/openapi.json`.
- **Success Envelope:**
  ```json
  {
    "data": {},
    "meta": {
      "request_id": "req_01J...",
      "timestamp": "2026-12-21T00:00:00Z",
      "version": "1.0.0",
      "pagination": {
        "next_cursor": null,
        "has_more": false,
        "limit": 20
      }
    }
  }
  ```
- **Error Envelope (RFC 9457 Problem Details):**
  Return `Content-Type: application/problem+json` for all 4xx/5xx responses:
  ```json
  {
    "type": "https://nexus-api.dev/errors/validation-error",
    "title": "Validation Failed",
    "status": 422,
    "detail": "One or more request fields failed schema validation.",
    "instance": "/v1/hub/expenses",
    "request_id": "req_01J...",
    "errors": [
      { "field": "amount_minor", "message": "Must be a positive integer" }
    ]
  }
  ```
- **Cursor Pagination:** Every list endpoint supports `?limit=20` (max `100`), `?cursor=<opaque_base64>`, `?sort=-created_at`, `?q=<search>`, and `?include_deleted=false`.
- **Idempotency:** All `POST` and `PUT` endpoints accept an optional `Idempotency-Key` header (cached 24 hours per actor + path + body hash). Replaying the same key returns the original response with `X-Idempotent-Replay: true`; reusing a key with a different payload returns `409 Conflict`.

### Dual Authentication & Authorization (`/v1/auth`)

1. **Scoped API Keys (`X-API-Key` header):**
   - Format: `napi_live_<32_random_base62_chars>`.
   - Only the prefix (`napi_live_xxxx`) and SHA-256 hash are stored; the raw key is shown **once** on creation.
   - Supported scopes: `profile:write`, `hub:read`, `hub:write`, `ai:exec`, `ai:admin`, `catalog:write`, `system:read`, `admin:*`.
   - Bootstrap support: `MASTER_API_KEY` env var acts as a root `admin:*` key for headless cloud bootstrapping.
2. **JWT Access & Refresh Tokens (`Authorization: Bearer <token>`):**
   - `POST /v1/auth/token` — Exchange admin credentials or a valid `admin:*` API key for a short-lived access JWT (15 min) + opaque refresh token (7 days).
   - `POST /v1/auth/refresh` — Rotate refresh token (old token is immediately revoked; reuse detection revokes the token family).
   - `POST /v1/auth/revoke` — Revoke current refresh token.
   - `GET /v1/auth/keys`, `POST /v1/auth/keys`, `DELETE /v1/auth/keys/{id}` — Full API key lifecycle management (requires `admin:*`).
3. **Security Middleware:**
   - Sliding-window rate limiting: `120 req/min` per IP for public routes, configurable per-key RPM for authenticated routes, stricter `20 req/min` default on `/v1/ai/*`. Always return `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and `Retry-After` on `429`.
   - Security headers on every response: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Strict-Transport-Security`, and `X-Request-Id`.
   - Configurable CORS via `CORS_ORIGINS` env var.

---

## 4. COMPLETE A-TO-Z ENDPOINT SPECIFICATIONS

### Module 1: `/v1/profile` — Personal Identity, Portfolio & Live Presence

| Method | Path | Auth | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/v1/profile` | Public | Full profile JSON (bio, links, skills, featured projects). Supports `ETag` / `If-None-Match` (`304 Not Modified`). |
| `PATCH` | `/v1/profile` | `profile:write` | Partial update of profile fields, projects, or links. |
| `GET` | `/v1/profile/resume` | Public | Returns standardized JSON Resume v1 document. |
| `GET` | `/v1/profile/status` | Public | Returns current live presence (`state`, `message`, `activity_meta`). Auto-falls back to `offline` if `expires_at` has passed. |
| `PUT` | `/v1/profile/status` | `profile:write` | Updates live presence with optional `ttl_minutes` (default 60). |
| `GET` | `/v1/profile/badge.svg` | Public | Dynamically generates a clean, cacheable SVG status badge (for GitHub README embeds) reflecting live status and API uptime. |

### Module 2: `/v1/hub` — Personal Productivity & Life OS (All Private)

Requires `hub:read` for `GET` and `hub:write` for mutations:

- **Bookmarks (`/v1/hub/bookmarks`)**:
  - `GET /v1/hub/bookmarks` (filter by `tag`, `is_read`, `is_favorite`, `q`)
  - `POST /v1/hub/bookmarks` (supports optional `auto_enrich=true` to safely fetch page `<title>` and meta description with SSRF protection—block private/loopback IP ranges and enforce a 3-second timeout)
  - `GET / PATCH / DELETE /v1/hub/bookmarks/{id}` + `POST /v1/hub/bookmarks/{id}/restore`
- **Notes & Second Brain (`/v1/hub/notes`)**:
  - `GET /v1/hub/notes` (filter by `tag`, `is_pinned`, `q`)
  - `POST /v1/hub/notes` (auto-generates URL-safe slug if omitted)
  - `GET / PATCH / DELETE /v1/hub/notes/{id}` (every `PATCH` increments `version` and snapshots previous content into `note_revisions`)
  - `GET /v1/hub/notes/{id}/revisions` (returns version history)
- **Habits & Streaks (`/v1/hub/habits`)**:
  - `GET / POST /v1/hub/habits`, `PATCH / DELETE /v1/hub/habits/{id}`
  - `POST /v1/hub/habits/{id}/checkin` (idempotent daily check-in for `logged_date`, defaults to today UTC)
  - `GET /v1/hub/habits/{id}/stats` (computes `current_streak`, `longest_streak`, `completion_rate_30d`, and a 90-day calendar heatmap array)
- **Expenses & Budgets (`/v1/hub/expenses`)**:
  - `GET / POST /v1/hub/expenses`, `PATCH / DELETE /v1/hub/expenses/{id}`
  - `GET /v1/hub/expenses/summary?month=YYYY-MM` (returns total spend per currency in integer minor units + formatted display string, category breakdown, daily average, and month-over-month delta)
- **Bulk Portability**:
  - `GET /v1/hub/export?format=json|csv` — Exports all non-deleted hub records.
  - `POST /v1/hub/import` — Validates and imports a JSON export bundle atomically.

### Module 3: `/v1/ai` — Futuristic AI, Automation, Webhooks & MCP Gateway

Requires `ai:exec` (or `ai:admin` for webhook/prompt administration):

- **Provider-Agnostic LLM Router**:
  - Supports `AI_PROVIDER=mock | openai | gemini | anthropic | openai_compatible`.
  - `POST /v1/ai/complete` — Structured completion supporting `prompt` OR `template_slug + variables`, optional `json_schema` for structured output, and token/latency tracking in `ai_runs`.
  - `POST /v1/ai/stream` — Server-Sent Events (`text/event-stream`) token streaming with clean `event: token`, `event: done`, and `event: error` frames.
- **Prompt Vault (`/v1/ai/prompts`)**:
  - Full CRUD (`GET`, `POST`, `PATCH`, `DELETE`) for versioned reusable prompt templates with strict `{{variable}}` validation before execution.
- **Webhook & Automation Engine (`/v1/ai/webhooks`)**:
  - `GET / POST / DELETE /v1/ai/webhooks` — Register outbound webhook targets subscribed to internal events (`profile.status.updated`, `hub.bookmark.created`, `hub.habit.checked_in`, `catalog.item.completed`).
  - Outbound delivery engine signs every payload with `X-Nexus-Signature: sha256=<hmac>`, retries up to 3 times with exponential backoff, and logs attempts in `webhook_deliveries`.
  - `POST /v1/ai/webhooks/inbound/{source}` — Receives external webhooks (e.g., GitHub push events, shortcuts, IoT triggers), verifies `X-Hub-Signature-256` or `X-Webhook-Secret`, and can auto-update `/v1/profile/status` or log a bookmark/note.
  - `POST /v1/ai/cron/tick` — Protected by `X-Cron-Secret` (designed for GitHub Actions cron or Vercel Cron) to expire stale live statuses, retry failed webhooks, and prune expired refresh tokens.
- **MCP / Agent Tool Discovery**:
  - `GET /v1/ai/tools` — Returns a machine-readable JSON Schema manifest of safe Personal API actions (search bookmarks, log expense, check in habit, update status, query catalog) compatible with OpenAI function calling and Model Context Protocol (MCP) tool definitions.
  - `POST /v1/ai/tools/invoke` — Executes any declared tool by name with schema-validated arguments and full audit logging.

### Module 4: `/v1/catalog` — Custom Hobby, Media & Collections API

| Method | Path | Auth | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/v1/catalog` | Public (public items) / `catalog:write` (all items) | Filter by `domain`, `status`, `min_rating`, `tag`, `q` with cursor pagination. |
| `POST` | `/v1/catalog` | `catalog:write` | Add a new game, anime, movie, book, music, or custom item. |
| `GET` | `/v1/catalog/{id}` | Public (if `is_public=true`) | Retrieve item details and review. |
| `PATCH` | `/v1/catalog/{id}` | `catalog:write` | Update progress, status, rating, or review (emits `catalog.item.completed` webhook when status transitions to `completed`). |
| `DELETE` | `/v1/catalog/{id}` | `catalog:write` | Soft-delete item. |
| `GET` | `/v1/catalog/stats` | Public | Aggregated counts by domain and status, average ratings, and top-rated items. |

### Module 5: `/v1/system` — Cloud Observability, Health & Backups

| Method | Path | Auth | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Fast liveness check (`status: ok`, `uptime_seconds`, `version`). |
| `GET` | `/ready` | Public | Readiness probe testing storage connectivity, cache connectivity, and active modes (`storage_mode`, `cache_mode`, `ai_provider`). |
| `GET` | `/v1/system/metrics` | `system:read` | In-process telemetry: total requests, status code buckets, p50/p95 latency per route group, error rate, and AI run counts. |
| `GET` | `/v1/system/audit-logs` | `admin:*` | Paginated immutable audit trail of auth events, mutations, and tool invocations. |
| `POST` | `/v1/system/backup` | `admin:*` | Generates a complete JSON snapshot of all user data with SHA-256 checksum header (`X-Backup-Checksum`) for portable cloud backups. |

---

## 5. INTERACTIVE DOCS & GLASSMORPHIC CLOUD CONSOLE

1. **Interactive API Documentation:**
   - Expose `/openapi.json` (OpenAPI 3.1), `/docs` (Swagger UI), `/redoc` (ReDoc), and `/scalar` (modern **Scalar** API Reference UI with dark/light mode and built-in auth testing).
   - Provide `infra/scripts/export-postman.py` to generate a ready-to-import Postman / Insomnia collection JSON from `/openapi.json`.
2. **Mobile-Ready Control Console (`apps/console`):**
   - Build a sleek, responsive, Apple-inspired frosted-glass dark/light SPA (`backdrop-filter: blur`, crisp typography, clean spacing, mobile-first layout) that connects to the deployed API URL and stores the user's API key only in `sessionStorage`.
   - Include 4 tabs: **Live Health & Metrics**, **Quick Presence Toggle** (1-tap live status updater), **API Key Vault** (create/copy/revoke scoped keys), and **Quick Playground** (test `/v1/profile`, `/v1/hub`, `/v1/ai/complete`, and `/v1/catalog` directly from a phone browser).

---

## 6. 100% CLOUD-NATIVE GITHUB INFRASTRUCTURE

Configure everything so the repository is usable immediately from any device via GitHub:

1. **GitHub Codespaces (`.devcontainer/devcontainer.json` + `post-create.sh`):**
   - Base image with Python 3.13, Node.js 22, `uv`, `pnpm`, and `sqlite3`.
   - Forward ports `8000` (FastAPI Core), `8787` (Hono Gateway), and `5173` (Control Console) with descriptive labels.
   - `post-create.sh` installs all Python and Node dependencies, copies `.env.example` to `.env`, and prints a quick-start banner.
2. **GitHub Actions CI/CD (`.github/workflows/`):**
   - `ci.yml`: Runs on every push and PR — Python (`ruff check`, `ruff format --check`, `mypy`, `pytest --cov`), Gateway (`tsc --noEmit`, `vitest`), Console (`tsc --noEmit`, `vite build`), and `docker build` verification.
   - `contract-check.yml`: Exports OpenAPI JSON from `apps/core` and validates it against OpenAPI 3.1 schema rules.
   - `security.yml`: Runs dependency vulnerability checks (`pip-audit`, `npm audit`) and static analysis (`bandit`) weekly and on PRs.
   - `deploy-preview.yml`: Optional workflow_dispatch / cron job to trigger `POST /v1/ai/cron/tick` on the live cloud URL using GitHub Actions Secrets (`LIVE_API_URL`, `CRON_SECRET`).
3. **One-Click Cloud Deploy Configs:**
   - `infra/render.yaml`: Render Blueprint defining the `nexus-core` Python web service with health check `/health`, auto-deploy from `main`, and declared secret env vars.
   - `apps/gateway/vercel.json`: Vercel deployment configuration for Hono serverless functions.
   - `infra/docker-compose.yml`: Optional one-command full-stack container runner (Core + Gateway + Console + Postgres + Redis) for Codespaces or self-hosting.
   - `Makefile`: Unified shortcuts (`make dev`, `make test`, `make lint`, `make migrate`, `make smoke`, `make export-postman`).

---

## 7. STRICT 10-PHASE EXECUTION PROTOCOL FOR CODEX

Execute these phases in exact sequence. Do not skip verification gates.

1. **Phase 1 — Monorepo & Cloud Dev Foundation:** Create directory tree, `.gitignore`, `.env.example`, `Makefile`, `.devcontainer/*`, `packages/contracts/*`, and `apps/core/pyproject.toml` + `apps/gateway/package.json`. Verify dependencies install cleanly.
2. **Phase 2 — Core Middleware, Config & Error System (`apps/core`):** Implement Pydantic Settings config, structured JSON logging, request ID correlation, RFC 9457 error handler, security headers, sliding-window rate limiter, and idempotency middleware. Run `ruff` + `mypy`.
3. **Phase 3 — Swappable Storage & Cache Layers:** Implement `storage/base.py`, `storage/memory.py` (with rich seed data), `storage/models.py` (all 16 SQLAlchemy 2.0 async tables), `storage/sql.py`, Alembic initial migration, and `cache/` (memory + Redis). Write and pass `test_storage_parity.py` running identical CRUD assertions against both `memory` and `sqlite`.
4. **Phase 4 — Dual Auth & Scoped Permissions:** Implement `/v1/auth` (scoped API keys, `MASTER_API_KEY`, JWT access + rotating refresh tokens, revocation, audit logging). Write and pass `test_auth.py` covering missing keys, wrong scopes, expired keys, revoked tokens, and refresh reuse detection.
5. **Phase 5 — Profile & Catalog Modules (`/v1/profile`, `/v1/catalog`):** Implement all routes, ETag caching, live status TTL expiry, dynamic SVG badge generator, catalog stats, and pagination. Write and pass `test_profile.py` and `test_catalog.py`.
6. **Phase 6 — Personal Hub Module (`/v1/hub`):** Implement bookmarks (with SSRF-safe metadata enricher), versioned notes + revisions, habits + streak/heatmap calculator, expenses (integer minor units) + monthly summary, and JSON/CSV bulk export/import. Write and pass `test_hub.py`.
7. **Phase 7 — Futuristic AI, Webhooks & MCP Module (`/v1/ai` + `/v1/system`):** Implement provider-agnostic LLM router (`mock`, `openai`, `gemini`, `anthropic`, `openai_compatible`), SSE streaming, prompt vault, signed outbound/inbound webhooks with retry logic, cron tick, MCP tool manifest + invoker, metrics, audit logs, and signed backup export. Write and pass `test_ai.py` and `test_system.py`.
8. **Phase 8 — Hono Edge Gateway (`apps/gateway`):** Implement TypeScript Hono gateway with Zod validation, auth verification, rate limiting, Scalar unified docs, edge profile/catalog routes, and resilient proxy to `apps/core`. Write and pass `gateway.test.ts` + `tsc --noEmit`.
9. **Phase 9 — Glassmorphic Control Console (`apps/console`):** Build the responsive React + Tailwind SPA with all 4 panels wired to the live API. Verify `tsc --noEmit` and `vite build` succeed with zero warnings/errors.
10. **Phase 10 — Cloud Deployment, CI/CD & Final Verification:** Write `Dockerfile`, `infra/render.yaml`, `infra/docker-compose.yml`, all 4 GitHub Actions workflows, `infra/scripts/smoke-test.sh`, `infra/scripts/export-postman.py`, `ARCHITECTURE.md`, `SECURITY.md`, and a complete `README.md` with architecture diagrams, GitHub Codespaces badge, Deploy to Render / Vercel buttons, exact curl examples, and environment variable reference table. Run the full test suite (`make lint && make test && make smoke`) and verify 100% pass rate before concluding.

---

## 8. FINAL DEFINITION OF DONE

Before finishing, output a concise verification summary confirming:

- Exact test pass counts and coverage for `apps/core`, `apps/gateway`, and `apps/console`.
- Confirmation that `STORAGE_MODE=memory` and `STORAGE_MODE=sqlite` both pass full storage parity tests.
- Confirmation that `/health`, `/ready`, `/docs`, `/scalar`, `/openapi.json`, `/v1/profile/badge.svg`, `/v1/ai/stream`, and `/v1/ai/tools` were live-tested via `smoke-test.sh`.
- Exact step-by-step GitHub + Neon + Upstash + Render + Vercel deployment checklist so the user can push to GitHub and go live in under 10 minutes.
