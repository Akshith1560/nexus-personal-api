#!/usr/bin/env bash
# Create disposable loopback-only services. Never inherit remote database URLs.
set -euo pipefail
set +x
cd "$(dirname "$0")/../../apps/core"
case "$(docker context inspect --format '{{.Endpoints.docker.Host}}')" in
    unix://*|npipe://*) ;;
    *) echo "Use a local Docker context." >&2; exit 1 ;;
esac
if [[ -n ${DOCKER_HOST:-} && $DOCKER_HOST != unix://* && $DOCKER_HOST != npipe://* ]]; then
    echo "Use a local Docker daemon." >&2
    exit 1
fi

containers=()
cleanup() {
    for id in "${containers[@]}"; do
        docker rm -fv "$id" >/dev/null || echo "Check disposable container $id" >&2
    done
}
trap cleanup EXIT

export POSTGRES_PASSWORD
POSTGRES_PASSWORD="$(python -c 'import secrets; print(secrets.token_hex(24))')"
redis_id=$(docker run --rm -d -p 127.0.0.1::6379 redis:7-alpine)
containers+=("$redis_id")
pg_id=$(docker run --rm -d -p 127.0.0.1::5432 -e POSTGRES_PASSWORD postgres:16-alpine)
containers+=("$pg_id")

for _ in {1..30}; do
    if docker exec "$pg_id" pg_isready -h 127.0.0.1 -U postgres >/dev/null &&
       docker exec "$redis_id" redis-cli ping | grep -q PONG; then
        break
    fi
    sleep 1
done
docker exec "$pg_id" pg_isready -h 127.0.0.1 -U postgres >/dev/null
docker exec "$redis_id" redis-cli ping | grep -q PONG

pg_address=$(docker port "$pg_id" 5432/tcp)
redis_address=$(docker port "$redis_id" 6379/tcp)
export CACHE_MODE=redis STORAGE_MODE=postgres AI_PROVIDER=mock
export REDIS_URL="redis://$redis_address"
export DATABASE_URL="postgresql+asyncpg://postgres:$POSTGRES_PASSWORD@$pg_address/postgres"

PYTHONPATH=src uv run --locked python - <<'PY'
import asyncio
import os

from nexus_core.cache.redis import RedisCache


async def check():
    cache = RedisCache(os.environ["REDIS_URL"])
    try:
        await cache.set("sample", b"hi", 1)
        assert await cache.get("sample") == b"hi"
        await asyncio.sleep(1.2)
        assert await cache.get("sample") is None

        # Verify atomic SET NX EX lock semantics
        assert await cache.set_if_absent("lock:test", b"1", 10) is True
        assert await cache.set_if_absent("lock:test", b"1", 10) is False
        await cache.delete("lock:test")
        assert await cache.set_if_absent("lock:test", b"1", 10) is True

        # Verify atomic Lua sliding-window rate limiter under concurrency
        hits = await asyncio.gather(
            *[cache.rate_limit_hit("rl:verify", limit=3, window_seconds=60) for _ in range(7)]
        )
        assert sum(1 for ok, _, _ in hits if ok) == 3
        assert sum(1 for ok, _, _ in hits if not ok) == 4
        print("Redis TTL, atomic SET NX locks, and Lua sliding-window rate limiter passed")
    finally:
        await cache.close()


asyncio.run(check())
PY
uv run --locked alembic upgrade head
uv run --locked alembic check
uv run --locked pytest -q --tb=no tests/test_auth.py tests/test_replay.py tests/test_catalog.py tests/test_profile.py tests/test_recovery.py tests/test_hub.py tests/test_redis_primitives.py tests/test_webhooks.py

# Restore inside the disposable container only. No dump is written to the host.
docker exec "$pg_id" createdb -U postgres nexus_restore
docker exec "$pg_id" pg_dump -U postgres -Fc postgres |
    docker exec -i "$pg_id" pg_restore -U postgres --exit-on-error --single-transaction -d nexus_restore
export DATABASE_URL="postgresql+asyncpg://postgres:$POSTGRES_PASSWORD@$pg_address/nexus_restore"
uv run --locked alembic check

# Compare every application table without printing rows, hashes or credentials.
PYTHONPATH=src uv run --locked python - <<'PY'
import asyncio
import os

from urllib.parse import urlsplit
import asyncpg
from nexus_core.storage.models import metadata


async def verify():
    connection = dict(
        user="postgres",
        password=os.environ["POSTGRES_PASSWORD"],
        host="127.0.0.1",
        port=urlsplit(os.environ["DATABASE_URL"]).port,
    )
    source = await asyncpg.connect(database="postgres", **connection)
    restored = await asyncpg.connect(database="nexus_restore", **connection)
    try:
        records = 0
        for table in metadata.sorted_tables:
            query = f'SELECT * FROM "{table.name}" ORDER BY id'
            rows = await source.fetch(query)
            if rows != await restored.fetch(query):
                raise RuntimeError(f"Recovery mismatch in {table.name}")
            records += len(rows)
        if not records:
            raise RuntimeError("No test records were restored")
        print(f"Restore matched {len(metadata.tables)} tables and {records} synthetic records")
    finally:
        await source.close()
        await restored.close()


asyncio.run(verify())
PY
