"use client";

import { useEffect, useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";

type UsageResponse = {
  items: { latency_ms: number; status: string }[];
  summary: {
    count: number;
    total_input_tokens: number;
    total_output_tokens: number;
  };
};

export default function AiUsagePage() {
  const { apiFetch, apiKey } = useNexus();
  const [data, setData] = useState<UsageResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<UsageResponse>("/v1/ai/runs?limit=100", {
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Unable to fetch usage metrics.");
        return;
      }
      setData(res.data);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (apiKey) void load();
  }, [apiKey]);

  const avgLatency =
    data && data.items.length > 0
      ? Math.round(
          data.items.reduce((acc, r) => acc + r.latency_ms, 0) / data.items.length,
        )
      : null;

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="AI Studio"
        title="Usage & Token Accounting"
        description="Redacted token totals and average latency computed directly from your live /v1/ai/runs ledger."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "AI Studio", href: "/ai" },
          { label: "Usage" },
        ]}
        actions={
          <button type="button" className="btn" disabled={busy || !apiKey} onClick={() => void load()}>
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      <AuthGate scopeHint="ai:exec">
        {error && <p role="alert" className="inline-error">{error}</p>}
        <div className="kpi-grid">
          <article className="focus-block">
            <small className="eyebrow">Recorded Runs</small>
            <strong className="metric-val">{data ? data.summary.count : "—"}</strong>
            <p className="muted-copy">Last 100 executions</p>
          </article>
          <article className="focus-block">
            <small className="eyebrow">Input Tokens</small>
            <strong className="metric-val">
              {data ? data.summary.total_input_tokens : "—"}
            </strong>
            <p className="muted-copy">Measured prompt volume</p>
          </article>
          <article className="focus-block">
            <small className="eyebrow">Output Tokens</small>
            <strong className="metric-val">
              {data ? data.summary.total_output_tokens : "—"}
            </strong>
            <p className="muted-copy">Measured completion volume</p>
          </article>
          <article className="focus-block">
            <small className="eyebrow">Average Latency</small>
            <strong className="metric-val">
              {avgLatency !== null ? `${avgLatency} ms` : "—"}
            </strong>
            <p className="muted-copy">
              <Activity className="inline-icon" aria-hidden /> Observed response time
            </p>
          </article>
        </div>
      </AuthGate>
    </div>
  );
}
