"""Run from apps/core with uv run --locked export_contract.py."""

import json
from pathlib import Path

from openapi_spec_validator import validate

from src.nexus_core.main import app

if __name__ == "__main__":
    spec = app.openapi()
    validate(spec)
    dest = Path(__file__).resolve().parents[2] / "packages/contracts/openapi.json"
    dest.write_text(json.dumps(spec, indent=2, sort_keys=True) + "\n", encoding="utf-8")
