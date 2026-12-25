"use client";

import { useEffect, useState } from "react";
import { History, RefreshCw } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader, StatusPill } from "../../../components/StateViews";

type AiRun = {
  id: string;
  template_slug: string | null;
  provider: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  latency_ms: number;
  status: string;
  created_at: string;
};

export default function AiHistoryPage() {
  const { apiFetch, apiKey } = useNexus();
  const [runs, setRuns] = useState<AiRun[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<{ items: AiRun[] }>("/v1/ai/runs?limit=50", {
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Failed to load AI run history.");
        return;
      }
      setRuns(res.data?.items || []);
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
        eyebrow="AI Studio"
        title="Run History"
        description="Redacted execution metadata from /v1/ai/runs. Raw prompt and completion contents are never stored in logs."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "AI Studio", href: "/ai" },
          { label: "Run History" },
        ]}
        actions={
          <button type="button" className="btn" disabled={busy || !apiKey} onClick={() => void load()}>
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      <AuthGate scopeHint="ai:exec">
        <article className="focus-block">
          <h2>
            <History aria-hidden /> Recent Runs ({runs.length})
          </h2>
          {error && <p role="alert" className="inline-error">{error}</p>}
          {runs.length === 0 ? (
            <p className="muted-copy">No AI runs recorded yet.</p>
          ) : (
            <div className="grouped-list">
              {runs.map((r) => (
                <div className="grouped-row" key={r.id}>
                  <div>
                    <strong>{r.model}</strong> ({r.provider})
                    {r.template_slug ? ` · ${r.template_slug}` : ""}
                    <div className="muted-copy">
                      {r.input_tokens} in / {r.output_tokens} out tokens · {r.latency_ms} ms · {r.created_at}
                    </div>
                  </div>
                  <div style={{ marginLeft: "auto" }}>
                    <StatusPill
                      tone={r.status === "completed" ? "ok" : "warn"}
                      label={r.status}
                    />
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
