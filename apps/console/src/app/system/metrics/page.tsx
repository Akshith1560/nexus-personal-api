"use client";

import { Database, RefreshCw } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";

export default function SystemMetricsPage() {
  const { metrics, busy, refreshAll } = useNexus();

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="System Center"
        title="System Metrics"
        description="Real database row counts, measured process uptime, and runtime adapter status from /v1/system/metrics."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "System", href: "/system" },
          { label: "Metrics" },
        ]}
        actions={
          <button type="button" className="btn" disabled={busy} onClick={() => void refreshAll()}>
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      <AuthGate scopeHint="system:read">
        {metrics ? (
          <>
            <div className="kpi-grid">
              <article className="focus-block">
                <small className="eyebrow">API Version</small>
                <strong className="metric-val">{metrics.version}</strong>
                <p className="muted-copy">{metrics.environment || "live"}</p>
              </article>
              <article className="focus-block">
                <small className="eyebrow">Measured Uptime</small>
                <strong className="metric-val">
                  {metrics.uptime_seconds !== undefined ? `${metrics.uptime_seconds}s` : "—"}
                </strong>
                <p className="muted-copy">Current worker process</p>
              </article>
              <article className="focus-block">
                <small className="eyebrow">Storage Adapter</small>
                <strong className="metric-val">{metrics.storage_mode}</strong>
                <p className="muted-copy">SQLAlchemy async store</p>
              </article>
              <article className="focus-block">
                <small className="eyebrow">Cache Adapter</small>
                <strong className="metric-val">{metrics.cache_mode}</strong>
                <p className="muted-copy">Rate limit &amp; replay store</p>
              </article>
            </div>

            <article className="focus-block">
              <h2>
                <Database aria-hidden /> Live Table Counts
              </h2>
              <div className="grouped-list">
                {Object.entries(metrics.counts).map(([table, count]) => (
                  <div className="grouped-row" key={table}>
                    <code>{table}</code>
                    <strong style={{ marginLeft: "auto" }}>{count}</strong>
                  </div>
                ))}
              </div>
            </article>
          </>
        ) : (
          <article className="focus-block">
            <p className="muted-copy">Syncing live metrics from /v1/system/metrics...</p>
          </article>
        )}
      </AuthGate>
    </div>
  );
}
