#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
uv sync --project apps/core --locked --quiet
export MASTER_API_KEY=$(python -c 'import secrets; print(secrets.token_hex(32))')
export STORAGE_MODE=memory CACHE_MODE=memory AI_PROVIDER=mock ALLOW_WEBHOOK_DELIVERY=false
base=http://127.0.0.1:18273
apps/core/.venv/bin/uvicorn nexus_core.main:app --app-dir apps/core/src --no-access-log --port 18273 >/dev/null &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" || true' EXIT
for i in {1..60}; do
  kill -0 "$pid"
  if curl -fs "$base/ready" >/dev/null; then break; fi
  sleep .5
done
kill -0 "$pid"
for route in health ready docs scalar redoc openapi.json v1/profile/badge.svg; do
  curl -fsS "$base/$route" >/dev/null
  echo "OK /$route"
done
private() {
  printf 'header = "X-API-Key: %s"\n' "$MASTER_API_KEY" | curl -fsS --config - "$@"
}
private "$base/v1/ai/tools" | grep 'search_bookmarks' >/dev/null
private "$base/v1/ai/stream" -H 'Content-Type: application/json' -d '{"prompt":"Hello"}' | grep '^event: done' >/dev/null
echo "OK tools and SSE"
