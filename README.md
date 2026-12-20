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

The bootstrap preserves an existing .env. RATE_LIMIT_RPM defaults to 120 per client IP. STORAGE_MODE and CACHE_MODE currently accept only memory and AI_PROVIDER accepts only mock. These settings reserve configuration for upcoming services.

## Scope

The core provides request IDs, JSON request logs, problem details, security headers and single-process rate limits. POST and PUT replay is tested on a test-only route. It caches successful JSON responses in memory for up to 24 hours subject to eviction. Revisit authorization before enabling replay on private routes. No authentication or persistent data yet. Keep the development server private.

Gateway and console have dependency manifests only. Shared schemas live in packages/contracts. See CODEX_PROMPT.md for the full roadmap. Next is phase 3, storage and cache parity.
