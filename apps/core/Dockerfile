FROM python:3.13-slim-bookworm AS builder
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never
WORKDIR /app
RUN --mount=type=secret,id=ca,target=/etc/ssl/certs/ca-certificates.crt pip install --no-cache-dir uv
COPY pyproject.toml uv.lock ./
RUN --mount=type=secret,id=ca,target=/etc/ssl/certs/ca-certificates.crt SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt uv sync --locked --no-dev
COPY src src
COPY alembic alembic
COPY alembic.ini .

FROM python:3.13-slim-bookworm AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH" \
    PYTHONPATH=/app/src \
    PORT=8000
RUN groupadd --system --gid 1001 nexus \
    && useradd --system --uid 1001 --gid nexus --create-home --shell /usr/sbin/nologin nexus
WORKDIR /app
COPY --from=builder --chown=nexus:nexus /app /app
USER nexus
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"8000\")}/health', timeout=2)"
CMD ["sh","-ec","if [ \"$STORAGE_MODE\" = postgres ]; then alembic upgrade head; fi; exec uvicorn nexus_core.main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
