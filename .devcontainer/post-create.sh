set -eu
command -v uv || python -m pip install uv
uv sync --project apps/core --locked
npm ci
test -f .env || cp .env.example .env
echo "Nexus ready. Run make dev and open /docs on port 8000."
