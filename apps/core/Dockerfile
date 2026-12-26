FROM python:3.13-slim
WORKDIR /app
RUN --mount=type=secret,id=ca,target=/etc/ssl/certs/ca-certificates.crt pip install --no-cache-dir uv && useradd --create-home nexus
COPY pyproject.toml uv.lock ./
RUN --mount=type=secret,id=ca,target=/etc/ssl/certs/ca-certificates.crt SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt uv sync --locked --no-dev
COPY --chown=nexus:nexus src src
COPY --chown=nexus:nexus alembic alembic
COPY --chown=nexus:nexus alembic.ini .
ENV PATH="/app/.venv/bin:$PATH" PYTHONPATH=/app/src
USER nexus
EXPOSE 8000
CMD ["sh","-ec","if [ \"$STORAGE_MODE\" = postgres ]; then alembic upgrade head; fi; exec uvicorn nexus_core.main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
