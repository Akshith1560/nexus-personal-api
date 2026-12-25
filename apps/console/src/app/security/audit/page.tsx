"use client";

import { useEffect, useState } from "react";
import { RefreshCw, ShieldAlert } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";

type AuditRecord = {
  id: string;
  actor_type: string;
  actor_id: string;
  action: string;
  resource_type: string;
  resource_id: string;
  request_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

export default function SecurityAuditPage() {
  const { apiFetch, apiKey } = useNexus();
  const [items, setItems] = useState<AuditRecord[]>([]);
  const [actionFilter, setActionFilter] = useState("");
  const [resourceFilter, setResourceFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setBusy(true);
    try {
      const qs = new URLSearchParams({ limit: "50" });
      if (actionFilter.trim()) qs.set("action", actionFilter.trim());
      if (resourceFilter.trim()) qs.set("resource_type", resourceFilter.trim());
      const res = await apiFetch<{ items: AuditRecord[] }>(
        `/v1/system/audit?${qs.toString()}`,
        { requireKey: true },
      );
      if (!res.ok) {
        setError(res.error || "Failed to load audit log.");
        return;
      }
      setItems(res.data?.items || []);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (apiKey) void load();
  }, [apiKey]);

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Security Center"
        title="Audit Log"
        description="Filterable, redacted audit log from /v1/system/audit."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Security", href: "/security" },
          { label: "Audit Log" },
        ]}
        actions={
          <button type="button" className="btn" disabled={busy || !apiKey} onClick={() => void load()}>
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      <AuthGate scopeHint="system:read">
        <article className="focus-block">
          <div className="two-col-grid">
            <label>
              Filter by Action
              <input
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                placeholder="e.g. ai.run"
              />
            </label>
            <label>
              Filter by Resource Type
              <input
                value={resourceFilter}
                onChange={(e) => setResourceFilter(e.target.value)}
                placeholder="e.g. ai_run"
              />
            </label>
          </div>
          <div className="row">
            <button type="button" className="btn primary" disabled={busy} onClick={() => void load()}>
              Apply Filters
            </button>
          </div>
          {error && <p role="alert" className="inline-error">{error}</p>}

          <h2>
            <ShieldAlert aria-hidden /> Audit Events ({items.length})
          </h2>
          {items.length === 0 ? (
            <p className="muted-copy">No matching audit records.</p>
          ) : (
            <div className="grouped-list">
              {items.map((row) => (
                <div className="grouped-row" key={row.id}>
                  <div>
                    <strong>{row.action}</strong> · <code>{row.resource_type}</code>
                    <div className="muted-copy">
                      Actor: {row.actor_type} · Request: <code>{row.request_id}</code> · {row.created_at}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </AuthGate>
    </div>
  );
}
