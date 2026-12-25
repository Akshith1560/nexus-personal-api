"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Code2, RefreshCw } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { PageHeader } from "../../../components/StateViews";

type EndpointRow = { method: string; path: string; summary: string };

export default function DocsApiPage() {
  const { apiFetch, connectionState } = useNexus();
  const [rows, setRows] = useState<EndpointRow[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadSpec() {
    setBusy(true);
    try {
      const res = await apiFetch<{
        paths?: Record<string, Record<string, { summary?: string }>>;
      }>("/openapi.json");
      if (res.ok && res.data?.paths) {
        const list: EndpointRow[] = [];
        for (const [p, ops] of Object.entries(res.data.paths)) {
          for (const [m, op] of Object.entries(ops)) {
            if (["get", "post", "put", "patch", "delete"].includes(m.toLowerCase())) {
              list.push({
                method: m.toUpperCase(),
                path: p,
                summary: op.summary || p,
              });
            }
          }
        }
        setRows(list);
      }
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (connectionState === "connected") void loadSpec();
  }, [connectionState]);

  const filtered = rows.filter((r) =>
    `${r.method} ${r.path} ${r.summary}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Documentation"
        title="OpenAPI 3.1 Reference"
        description="Endpoints discovered live from your connected NEXUS backend /openapi.json contract."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Docs", href: "/docs" },
          { label: "API Reference" },
        ]}
        actions={
          <button
            type="button"
            className="btn"
            disabled={busy || connectionState !== "connected"}
            onClick={() => void loadSpec()}
          >
            <RefreshCw aria-hidden /> Sync Contract
          </button>
        }
      />

      <article className="focus-block">
        <div className="card-head">
          <h2>
            <Code2 aria-hidden /> Discovered Operations ({filtered.length})
          </h2>
          <input
            type="search"
            aria-label="Filter API endpoints"
            placeholder="Filter path or method..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ maxWidth: 260 }}
          />
        </div>
        {filtered.length === 0 ? (
          <p className="muted-copy">
            Connect your live FastAPI backend in Settings → Connectivity to inspect all OpenAPI 3.1
            operations.
          </p>
        ) : (
          <div className="grouped-list">
            {filtered.map((r) => (
              <Link
                key={`${r.method}-${r.path}`}
                href={`/playground?path=${encodeURIComponent(r.path)}`}
                className="grouped-row"
              >
                <span className="http-badge">{r.method}</span>
                <code>{r.path}</code>
                <span className="row-desc">{r.summary}</span>
                <ChevronRight aria-hidden />
              </Link>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
