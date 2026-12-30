run = uv run --project apps/core
dev:
	$(run) uvicorn nexus_core.main:app --app-dir apps/core/src --no-access-log --reload --host 0.0.0.0
lint:
	cd apps/core && uv run ruff check && uv run ruff format --check && uv run mypy src
	pnpm --filter @nexus/gateway typecheck
	pnpm --filter @nexus/console typecheck
test:
	cd apps/core && uv run pytest --cov=nexus_core
	pnpm --filter @nexus/gateway test
	pnpm --filter @nexus/console build
	pnpm --filter @nexus/console test
migrate:
	cd apps/core && uv run alembic upgrade head
smoke:
	bash infra/scripts/smoke-test.sh
export-postman:
	node --experimental-strip-types infra/scripts/export-postman.mts
gateway:
	pnpm --filter @nexus/gateway dev
console:
	pnpm --filter @nexus/console dev
.PHONY: dev lint test migrate smoke export-postman gateway console
