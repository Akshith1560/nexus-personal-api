# syntax=docker/dockerfile:1.7

FROM ghcr.io/astral-sh/uv:0.10.12-python3.13-bookworm-slim AS builder

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never

WORKDIR /app

COPY apps/core/pyproject.toml apps/core/uv.lock ./apps/core/
RUN uv sync --project apps/core --locked --no-dev --no-install-project

COPY apps/core/alembic.ini ./apps/core/
COPY apps/core/alembic ./apps/core/alembic
COPY apps/core/src ./apps/core/src

FROM python:3.13-slim-bookworm AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/apps/core/.venv/bin:$PATH" \
    PORT=8000

RUN groupadd --system --gid 1001 nexus \
    && useradd --system --uid 1001 --gid nexus --home-dir /app --shell /usr/sbin/nologin nexus

WORKDIR /app

COPY --from=builder --chown=nexus:nexus /app/apps/core /app/apps/core

USER nexus

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"8000\")}/health', timeout=2)"

CMD ["sh", "-c", "exec uvicorn nexus_core.main:app --app-dir /app/apps/core/src --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
