"""Run the Nexus core checks in an isolated environment using only stdlib + uv."""

import os
import subprocess
import tempfile
from pathlib import Path

CORE = Path(__file__).resolve().parents[2] / "apps" / "core"


def main() -> None:
    with tempfile.TemporaryDirectory() as directory:
        env = os.environ.copy()
        env.update(
            DATABASE_URL=f"sqlite+aiosqlite:///{Path(directory).as_posix()}/test.db",
            STORAGE_MODE="memory",
            CACHE_MODE="memory",
            AI_PROVIDER="mock",
            RATE_LIMIT_RPM="120",
            CORS_ORIGINS="[]",
        )
        for args in [
            ["ruff", "check"],
            ["ruff", "format", "--check"],
            ["mypy", "src"],
            ["pytest", "-q", "--cov=nexus_core"],
        ]:
            subprocess.run(
                ["uv", "run", "--locked", *args], cwd=CORE, env=env, check=True
            )


if __name__ == "__main__":
    main()
