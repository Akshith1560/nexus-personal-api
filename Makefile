run = uv run --project apps/core
.PHONY: dev prod lint test verify migrate export-contract docker-build

dev:
	$(run) uvicorn nexus_core.main:app --app-dir apps/core/src --no-access-log --reload --host 0.0.0.0

prod:
	$(run) uvicorn nexus_core.main:app --app-dir apps/core/src --no-access-log --host 0.0.0.0 --port $${PORT:-8000}

lint:
	cd apps/core && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy src

test:
	cd apps/core && uv run --locked pytest --cov=nexus_core

verify:
	python infra/scripts/verify.py

migrate:
	cd apps/core && uv run --locked alembic upgrade head

export-contract:
	cd apps/core && uv run --locked export_contract.py

docker-build:
	docker build -f apps/core/Dockerfile -t nexus-core:local .
