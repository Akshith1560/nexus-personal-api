run = uv run --project apps/core
dev:
	$(run) uvicorn nexus_core.main:app --app-dir apps/core/src --no-access-log --reload --host 0.0.0.0
lint:
	cd apps/core && uv run ruff check && uv run ruff format --check && uv run mypy src
test:
	cd apps/core && uv run pytest --cov=nexus_core
migrate:
	cd apps/core && uv run alembic upgrade head
