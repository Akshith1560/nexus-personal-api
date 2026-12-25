"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Copy, Play, RefreshCw, Terminal } from "lucide-react";
import { useNexus } from "../../lib/nexus-context";
import { PageHeader, StatusPill } from "../../components/StateViews";

const DEFAULT_ENDPOINTS = [
  { method: "GET", path: "/health", summary: "Process liveness" },
  { method: "GET", path: "/ready", summary: "Dependency readiness" },
  { method: "GET", path: "/v1/profile", summary: "Public profile" },
  { method: "GET", path: "/v1/profile/status", summary: "Live presence" },
  { method: "GET", path: "/v1/catalog", summary: "Catalog items" },
  { method: "GET", path: "/v1/catalog/stats", summary: "Catalog statistics" },
  { method: "GET", path: "/v1/hub/bookmarks", summary: "Private bookmarks" },
  { method: "GET", path: "/v1/hub/notes", summary: "Private notes" },
  { method: "GET", path: "/v1/ai/providers", summary: "AI provider discovery" },
  { method: "GET", path: "/v1/ai/runs", summary: "Redacted AI runs" },
  { method: "GET", path: "/v1/system/metrics", summary: "System metrics" },
  { method: "GET", path: "/v1/system/backup/status", summary: "Backup readiness" },
  { method: "GET", path: "/v1/system/audit", summary: "Audit log" },
];

type HistoryEntry = {
  id: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  timestamp: string;
};

function PlaygroundInner() {
  const params = useSearchParams();
  const { apiFetch, apiBase, apiKey, connectionState } = useNexus();

  const [endpoints, setEndpoints] = useState(DEFAULT_ENDPOINTS);
  const [method, setMethod] = useState("GET");
  const [path, setPath] = useState(params.get("path") || "/health");
  const [queryStr, setQueryStr] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<number | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [resHeaders, setResHeaders] = useState<Record<string, string>>({});
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    const q = params.get("path");
    if (q && q.startsWith("/")) setPath(q);
  }, [params]);

  async function discoverOpenApi() {
    const res = await apiFetch<{
      paths?: Record<string, Record<string, { summary?: string }>>;
    }>("/openapi.json");
    if (res.ok && res.data?.paths) {
      const discovered: typeof DEFAULT_ENDPOINTS = [];
      for (const [p, methods] of Object.entries(res.data.paths)) {
        for (const [m, op] of Object.entries(methods)) {
          if (["get", "post", "put", "patch", "delete"].includes(m.toLowerCase())) {
            discovered.push({
              method: m.toUpperCase(),
              path: p,
              summary: op.summary || p,
            });
          }
        }
      }
      if (discovered.length > 0) setEndpoints(discovered);
    }
  }

  useEffect(() => {
    if (connectionState === "connected") {
      void discoverOpenApi();
    }
  }, [connectionState]);

  async function sendRequest() {
    setError("");
    setBusy(true);
    try {
      if (!path.startsWith("/") || path.includes("://")) {
        setError("Only relative paths on your configured NEXUS backend are allowed.");
        return;
      }
      let parsedBody: unknown = undefined;
      if (method !== "GET" && method !== "DELETE" && bodyText.trim()) {
        try {
          parsedBody = JSON.parse(bodyText);
        } catch {
          setError("Request body must be valid JSON.");
          return;
        }
      }
      const fullPath = queryStr.trim()
        ? `${path}${path.includes("?") ? "&" : "?"}${queryStr.trim().replace(/^\?/, "")}`
        : path;

      const res = await apiFetch(fullPath, {
        method,
        body: parsedBody,
      });
      setStatus(res.status);
      setDurationMs(res.durationMs);
      setResHeaders(res.headers);
      if (!res.ok) {
        setError(res.error || `Request failed (${res.status})`);
      }
      setOutput(
        typeof res.raw === "string"
          ? res.raw
          : JSON.stringify(res.raw, null, 2),
      );
      setHistory((prev) => [
        {
          id: crypto.randomUUID(),
          method,
          path: fullPath,
          status: res.status,
          durationMs: res.durationMs,
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev.slice(0, 14),
      ]);
    } finally {
      setBusy(false);
    }
  }

  const curlSnippet = `curl -X ${method} "${apiBase || "https://your-nexus-api.example.com"}${path}${
    queryStr.trim() ? "?" + queryStr.trim().replace(/^\?/, "") : ""
  }"${apiKey ? ' -H "X-API-Key: <YOUR_SCOPED_API_KEY>"' : ""}${
    bodyText.trim() && method !== "GET"
      ? ` -H "Content-Type: application/json" -d '${bodyText.replace(/'/g, "'\\''")}'`
      : ""
  }`;

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Live API Runner"
        title="API Playground"
        description="Execute live requests against your configured NEXUS FastAPI backend. Outbound destinations are strictly locked to your configured backend origin."
        breadcrumbs={[{ label: "Overview", href: "/" }, { label: "API Playground" }]}
        actions={
          <button
            type="button"
            className="btn"
            onClick={() => void discoverOpenApi()}
            disabled={connectionState !== "connected"}
          >
            <RefreshCw aria-hidden /> Sync OpenAPI ({endpoints.length})
          </button>
        }
      />

      <article className="focus-block">
        <div className="form-stack">
          <div className="two-col-grid">
            <label>
              Discovered Endpoint
              <select
                aria-label="Endpoint preset"
                value={`${method} ${path}`}
                onChange={(e) => {
                  const [m, ...rest] = e.target.value.split(" ");
                  setMethod(m);
                  setPath(rest.join(" "));
                }}
              >
                {endpoints.map((ep) => (
                  <option
                    key={`${ep.method}-${ep.path}`}
                    value={`${ep.method} ${ep.path}`}
                  >
                    {ep.method} {ep.path} — {ep.summary}
                  </option>
                ))}
              </select>
            </label>
            <label>
              HTTP Method
              <select
                aria-label="HTTP Method"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="two-col-grid">
            <label>
              Relative Path
              <input
                aria-label="Relative API path"
                value={path}
                onChange={(e) => setPath(e.target.value)}
                placeholder="/v1/profile"
              />
            </label>
            <label>
              Query Parameters (optional)
              <input
                aria-label="Query string"
                value={queryStr}
                onChange={(e) => setQueryStr(e.target.value)}
                placeholder="limit=25"
              />
            </label>
          </div>

          {method !== "GET" && method !== "DELETE" && (
            <label>
              JSON Request Body
              <textarea
                aria-label="JSON Request Body"
                rows={4}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder='{"state": "coding"}'
              />
            </label>
          )}

          <div className="row">
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void sendRequest()}
            >
              <Play aria-hidden /> {busy ? "Sending..." : "Send Live Request"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                void navigator.clipboard?.writeText(curlSnippet);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
            >
              <Copy aria-hidden /> {copied ? "Copied curl" : "Copy curl (redacted)"}
            </button>
            {status !== null && (
              <StatusPill
                tone={status >= 200 && status < 300 ? "ok" : "danger"}
                label={`HTTP ${status} · ${durationMs ?? 0} ms`}
              />
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="inline-error">
            {error}
          </p>
        )}

        <pre aria-live="polite">
          {output || "Send a live request to inspect the actual backend response."}
        </pre>

        {Object.keys(resHeaders).length > 0 && (
          <details>
            <summary>Response Headers ({Object.keys(resHeaders).length})</summary>
            <pre>{JSON.stringify(resHeaders, null, 2)}</pre>
          </details>
        )}
      </article>

      <article className="focus-block">
        <div className="card-head">
          <h2>
            <Terminal aria-hidden /> Redacted Session History
          </h2>
          {history.length > 0 && (
            <button type="button" className="btn" onClick={() => setHistory([])}>
              Clear
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="muted-copy">
            No requests sent in this session yet. Credentials are never stored in history.
          </p>
        ) : (
          <div className="grouped-list">
            {history.map((h) => (
              <div className="grouped-row" key={h.id}>
                <span className="http-badge">{h.method}</span>
                <code>{h.path}</code>
                <span className="row-desc">
                  HTTP {h.status} · {h.durationMs} ms · {h.timestamp}
                </span>
              </div>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}

export default function PlaygroundPage() {
  return (
    <Suspense fallback={<section className="focus-block">Loading Playground...</section>}>
      <PlaygroundInner />
    </Suspense>
  );
}
