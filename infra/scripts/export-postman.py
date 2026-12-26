"""Generate a key-free Postman v2.1 collection from the checked API contract."""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[2] / "packages/contracts"
spec = json.loads((root / "openapi.json").read_text())
items = []
for path, operations in spec["paths"].items():
    for method, op in operations.items():
        if method not in {"get", "post", "put", "patch", "delete"}:
            continue
        request = {
            "method": method.upper(),
            "url": "{{baseUrl}}" + re.sub(r"{(\w+)}", r"{{\1}}", path),
            "description": op.get("description", op.get("summary", "")),
        }
        if op.get("security"):
            request["header"] = [{"key": "X-API-Key", "value": "{{apiKey}}"}]
        if "requestBody" in op:
            data = {"prompt": "Hello"} if path in ("/v1/ai/complete", "/v1/ai/stream") else {}
            request["body"] = {"mode":"raw","raw":json.dumps(data),"options":{"raw":{"language":"json"}}}
        items.append({"name": method.upper() + " " + path, "request": request})
collection = {
    "info": {"name": spec["info"]["title"], "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"},
    "variable": [{"key": "baseUrl", "value": "http://localhost:8000"}, {"key": "apiKey", "value": ""}],
    "item": items,
}
(root / "nexus.postman_collection.json").write_text(json.dumps(collection, indent=2) + "\n")
print(f"Exported {len(items)} requests")
