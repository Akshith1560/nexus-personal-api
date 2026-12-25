"use client";

import { HeartPulse, RefreshCw } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { PageHeader, StatusPill } from "../../../components/StateViews";

export default function SystemHealthPage() {
  const { health, connectionState, apiBase, busy, refreshAll } = useNexus();

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="System Center"
        title="Health & Readiness"
        description="Distinguishes process liveness (/health) from database and cache dependency readiness (/ready)."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "System", href: "/system" },
          { label: "Health" },
        ]}
        actions={
          <button type="button" className="btn primary" disabled={busy} onClick={() => void refreshAll()}>
            <RefreshCw aria-hidden /> Run Live Probe
          </button>
        }
      />

      <div className="three-col-grid">
        <article className="focus-block">
          <small className="eyebrow">Liveness (/health)</small>
          <strong className="metric-val">{health.liveness.toUpperCase()}</strong>
          <StatusPill
            tone={health.liveness === "ok" ? "ok" : health.liveness === "error" ? "danger" : "neutral"}
            label={health.liveness === "ok" ? "Process responding" : "No live response"}
          />
        </article>
        <article className="focus-block">
          <small className="eyebrow">Readiness (/ready)</small>
          <strong className="metric-val">{health.readiness.toUpperCase()}</strong>
          <StatusPill
            tone={health.readiness === "ok" ? "ok" : health.readiness === "degraded" ? "danger" : "neutral"}
            label={health.readiness === "ok" ? "DB & Cache ready" : "Not verified"}
          />
        </article>
        <article className="focus-block">
          <small className="eyebrow">Measured Latency</small>
          <strong className="metric-val">
            {health.latencyMs !== null ? `${health.latencyMs} ms` : "—"}
          </strong>
          <p className="muted-copy">
            Last check: {health.lastChecked ? new Date(health.lastChecked).toLocaleString() : "Never"}
          </p>
        </article>
      </div>

      <article className="focus-block">
        <h2>
          <HeartPulse aria-hidden /> Target Backend
        </h2>
        <p className="muted-copy">
          Origin: <code>{apiBase || "Not configured"}</code> · Connection state: <strong>{connectionState}</strong>
        </p>
        {health.error && <p role="alert" className="inline-error">{health.error}</p>}
      </article>
    </div>
  );
}
