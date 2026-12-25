"use client";

import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Bookmark,
  ChevronRight,
  Cpu,
  KeyRound,
  Layers,
  Radio,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
} from "lucide-react";
import { useNexus } from "../lib/nexus-context";
import { Art } from "./art";
import { StatusPill } from "../components/StateViews";

export default function OverviewPage() {
  const {
    connectionState,
    health,
    presence,
    catalogCount,
    metrics,
    apiKey,
    busy,
    refreshAll,
    enable3D,
    reducedMotion,
    setQuickControlOpen,
  } = useNexus();

  const healthLabel =
    connectionState === "unconfigured"
      ? "Not configured"
      : connectionState === "connecting"
        ? "Connecting..."
        : connectionState === "disconnected"
          ? "Disconnected"
          : health.readiness === "ok"
            ? "Operational"
            : "Degraded";

  const healthTone =
    connectionState === "connected" && health.readiness === "ok"
      ? "ok"
      : connectionState === "disconnected"
        ? "danger"
        : "warn";

  return (
    <div className="page-stack">
      {/* Flagship One UI Operating Hero */}
      <section className="hero-stage">
        <div className="hero-copy">
          <div className="hero-meta">
            <StatusPill tone={healthTone} label={healthLabel} />
            <span className="hero-pill-text">
              {connectionState === "connected"
                ? `Live Backend · ${health.latencyMs ?? "—"} ms`
                : "Live-First Personal Platform"}
            </span>
          </div>
          <h1>NEXUS Operating Center</h1>
          <p>
            Real-time control over your personal API, scoped keys, catalog, private Hub,
            and AI workflows — powered strictly by your live backend.
          </p>
          <div className="row">
            <Link className="btn primary-stage" href="/playground">
              <Terminal aria-hidden /> Open Playground
            </Link>
            <button
              type="button"
              className="btn secondary-stage"
              onClick={() => setQuickControlOpen(true)}
            >
              <SlidersHorizontal aria-hidden /> Quick Controls
            </button>
            <Link className="btn secondary-stage" href="/api-keys">
              <KeyRound aria-hidden /> Manage Keys
            </Link>
          </div>
        </div>
        <div className="hero-visual">
          <Art enabled={enable3D} reducedMotion={reducedMotion} />
        </div>
      </section>

      {/* Live Telemetry Focus Blocks */}
      <div className="kpi-grid">
        <article className="focus-block">
          <div className="card-head">
            <h2>
              <Activity aria-hidden /> API Health
            </h2>
            <button
              type="button"
              className="icon-btn sm"
              aria-label="Refresh health"
              disabled={busy}
              onClick={() => void refreshAll()}
            >
              <RefreshCw aria-hidden />
            </button>
          </div>
          <strong className="metric-val">{healthLabel}</strong>
          <p className="muted-copy">
            {health.latencyMs !== null
              ? `Measured latency · ${health.latencyMs} ms`
              : "No live measurement yet"}
          </p>
          <Link className="card-link" href="/system/health">
            Inspect /health &amp; /ready <ChevronRight aria-hidden />
          </Link>
        </article>

        <article className="focus-block">
          <div className="card-head">
            <h2>
              <Radio aria-hidden /> Live Presence
            </h2>
            <Link
              className="icon-btn sm"
              href="/settings/profile"
              aria-label="Edit presence"
            >
              <ArrowUpRight aria-hidden />
            </Link>
          </div>
          <strong className="metric-val">
            {connectionState === "connected"
              ? presence ?? "offline"
              : "Unavailable"}
          </strong>
          <p className="muted-copy">
            {connectionState === "connected"
              ? "Live state from /v1/profile/status"
              : "Connect backend to read presence"}
          </p>
          <button
            type="button"
            className="card-link-btn"
            onClick={() => setQuickControlOpen(true)}
          >
            Change in Quick Controls <ChevronRight aria-hidden />
          </button>
        </article>

        <article className="focus-block">
          <div className="card-head">
            <h2>
              <Layers aria-hidden /> Catalog
            </h2>
            <Link
              className="icon-btn sm"
              href="/catalog"
              aria-label="Open catalog"
            >
              <ArrowUpRight aria-hidden />
            </Link>
          </div>
          <strong className="metric-val">
            {catalogCount !== null
              ? `${catalogCount} ${catalogCount === 1 ? "item" : "items"}`
              : "—"}
          </strong>
          <p className="muted-copy">
            {catalogCount !== null
              ? "Authorized count from /v1/catalog/stats"
              : "Connect backend to load catalog count"}
          </p>
          <Link className="card-link" href="/catalog">
            Browse Catalog <ChevronRight aria-hidden />
          </Link>
        </article>

        <article className="focus-block">
          <div className="card-head">
            <h2>
              <Cpu aria-hidden /> AI Runtime
            </h2>
            <Link
              className="icon-btn sm"
              href="/ai/models"
              aria-label="Inspect AI providers"
            >
              <ArrowUpRight aria-hidden />
            </Link>
          </div>
          <strong className="metric-val">
            {metrics
              ? metrics.ai_configured
                ? metrics.ai_provider
                : metrics.ai_provider === "mock"
                  ? "Test Provider"
                  : "Not configured"
              : apiKey
                ? "Syncing..."
                : "Locked"}
          </strong>
          <p className="muted-copy">
            {metrics
              ? `${metrics.counts.ai_runs} audited runs · ${metrics.counts.prompt_templates} prompts`
              : "Unlock with scoped API key for live AI telemetry"}
          </p>
          <Link className="card-link" href="/ai">
            Open AI Studio <ChevronRight aria-hidden />
          </Link>
        </article>
      </div>

      {/* Personal Hub & Ecosystem Cards */}
      <div className="two-col-grid">
        <article className="focus-block">
          <small className="eyebrow">Private Workspace</small>
          <h2 className="section-title">Personal Hub</h2>
          <p className="muted-copy">
            Bookmarks with opt-in metadata reads, versioned Markdown notes, 90-day habit
            heatmaps, and multi-currency expenses.
          </p>
          {metrics ? (
            <div className="mini-stats">
              <span><strong>{metrics.counts.bookmarks}</strong> Bookmarks</span>
              <span><strong>{metrics.counts.notes}</strong> Notes</span>
              <span><strong>{metrics.counts.habits}</strong> Habits</span>
              <span><strong>{metrics.counts.expenses}</strong> Expenses</span>
            </div>
          ) : (
            <p className="muted-copy">
              Authenticate with a scoped API key to view live Hub counts.
            </p>
          )}
          <div className="row">
            <Link className="btn primary" href="/hub">
              <Bookmark aria-hidden /> Open Hub
            </Link>
            <Link className="btn" href="/hub/notes">
              Notes
            </Link>
            <Link className="btn" href="/hub/habits">
              Habits
            </Link>
            <Link className="btn" href="/hub/expenses">
              Expenses
            </Link>
          </div>
        </article>

        <article className="focus-block">
          <small className="eyebrow">Intelligence &amp; Operations</small>
          <h2 className="section-title">AI Studio &amp; System</h2>
          <p className="muted-copy">
            SSE token streaming with cancellation, immutable prompt versions, redacted usage
            accounting, and live system audit logs.
          </p>
          {metrics ? (
            <div className="mini-stats">
              <span><strong>{metrics.storage_mode}</strong> Storage</span>
              <span><strong>{metrics.cache_mode}</strong> Cache</span>
              <span><strong>{metrics.counts.audit_logs}</strong> Audit Events</span>
            </div>
          ) : (
            <p className="muted-copy">
              System telemetry requires <code>system:read</code> scope.
            </p>
          )}
          <div className="row">
            <Link className="btn primary" href="/ai/playground">
              <Sparkles aria-hidden /> AI Playground
            </Link>
            <Link className="btn" href="/system/metrics">
              <ShieldCheck aria-hidden /> System Metrics
            </Link>
          </div>
        </article>
      </div>

      {/* Quick Live API Requests */}
      <section className="focus-block">
        <div className="card-head">
          <div>
            <small className="eyebrow">Direct Links</small>
            <h2 className="section-title">Quick API Requests</h2>
          </div>
          <Link className="btn" href="/playground">
            Full Playground <ChevronRight aria-hidden />
          </Link>
        </div>
        <div className="grouped-list">
          {[
            { method: "GET", path: "/health", desc: "Process liveness probe" },
            { method: "GET", path: "/ready", desc: "Database & cache readiness" },
            { method: "GET", path: "/v1/profile", desc: "Public personal profile" },
            { method: "GET", path: "/v1/catalog/stats", desc: "Authorized catalog counts" },
            { method: "GET", path: "/v1/system/metrics", desc: "Live database & runtime metrics" },
          ].map((item) => (
            <Link
              key={item.path}
              href={`/playground?path=${encodeURIComponent(item.path)}`}
              className="grouped-row"
            >
              <span className="http-badge">{item.method}</span>
              <code>{item.path}</code>
              <span className="row-desc">{item.desc}</span>
              <ChevronRight aria-hidden />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
