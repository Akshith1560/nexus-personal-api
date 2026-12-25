"use client";

import { useEffect, useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";

type AuditItem = {
  id: string;
  action: string;
  resource_type: string;
  resource_id: string;
  request_id: string;
  created_at: string;
};

export default function SystemActivityPage() {
  const { apiFetch, apiKey } = useNexus();
  const [items, setItems] = useState<AuditItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<{ items: AuditItem[] }>("/v1/system/audit?limit=40", {
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Unable to load activity feed.");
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
        eyebrow="System Center"
        title="Activity Feed"
        description="Chronological live events recorded by your backend audit trail."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "System", href: "/system" },
          { label: "Activity" },
        ]}
        actions={
          <button type="button" className="btn" disabled={busy || !apiKey} onClick={() => void load()}>
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      <AuthGate scopeHint="system:read">
        <article className="focus-block">
          <h2>
            <Activity aria-hidden /> Recent System Events ({items.length})
          </h2>
          {error && <p role="alert" className="inline-error">{error}</p>}
          {items.length === 0 ? (
            <p className="muted-copy">No activity events recorded yet.</p>
          ) : (
            <div className="grouped-list">
              {items.map((ev) => (
                <div className="grouped-row" key={ev.id}>
                  <div>
                    <strong>{ev.action}</strong> · <code>{ev.resource_type}</code>
                    <div className="muted-copy">
                      Request <code>{ev.request_id}</code> · {ev.created_at}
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
