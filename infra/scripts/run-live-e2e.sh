#!/usr/bin/env bash
set -euo pipefail

# Runs the Console Playwright suite against an isolated live FastAPI + SQLite backend.
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
E2E_DB="${TMPDIR:-/tmp}/nexus-e2e-$$.db"
E2E_KEY="nx_e2e_synthetic_key_phase8_$(date +%s)_0123456789abcdef"
E2E_PORT="${NEXUS_E2E_PORT:-8010}"
API_URL="http://127.0.0.1:${E2E_PORT}"

cleanup() {
  if [[ -n "${API_PID:-}" ]]; then
    kill "${API_PID}" 2>/dev/null || true
    wait "${API_PID}" 2>/dev/null || true
  fi
  rm -f "${E2E_DB}" "${E2E_DB}-wal" "${E2E_DB}-shm"
}
trap cleanup EXIT

export STORAGE_MODE="sqlite"
export DATABASE_URL="sqlite+aiosqlite:///${E2E_DB}"
export CACHE_MODE="memory"
export CACHE_NAMESPACE="nexus-e2e-$$"
# Prevent concurrent loopback Playwright workers from exhausting the single-IP 120 rpm bucket.
# Production default rate_limit_rpm=120 in config.py remains completely unchanged.
export RATE_LIMIT_RPM="${NEXUS_E2E_RATE_LIMIT_RPM:-2000}"
export AI_PROVIDER="mock"
export MASTER_API_KEY="${E2E_KEY}"
export CORS_ORIGINS='["http://127.0.0.1:3198","http://localhost:3198"]'

echo "[e2e] Running Alembic migrations on isolated SQLite DB: ${E2E_DB}"
(cd "${ROOT_DIR}/apps/core" && uv run alembic upgrade head)

echo "[e2e] Starting live FastAPI backend on ${API_URL}"
(cd "${ROOT_DIR}/apps/core" && uv run uvicorn nexus_core.main:app --app-dir src --host 127.0.0.1 --port "${E2E_PORT}" --log-level warning) &
API_PID=$!

for i in $(seq 1 40); do
  if curl -fsS "${API_URL}/health" >/dev/null 2>&1; then
    break
  fi
  sleep 0.25
done
curl -fsS "${API_URL}/health" >/dev/null
curl -fsS "${API_URL}/ready" >/dev/null
echo "[e2e] Live FastAPI backend is healthy and ready."

export NEXUS_E2E_API_URL="${API_URL}"
export NEXUS_E2E_API_KEY="${E2E_KEY}"

cd "${ROOT_DIR}"
pnpm --filter @nexus/console test
