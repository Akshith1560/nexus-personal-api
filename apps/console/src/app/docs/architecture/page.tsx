"use client";

import { PageHeader } from "../../../components/StateViews";

export default function DocsArchitecturePage() {
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Documentation"
        title="Architecture"
        description="Modular monolith core, multi-route Next.js App Router console, and strict privacy-first boundaries."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Docs", href: "/docs" },
          { label: "Architecture" },
        ]}
      />
      <article className="focus-block">
        <h2>System Layers</h2>
        <div className="grouped-list">
          <div className="grouped-row">
            <strong>Core API (apps/core)</strong>
            <span className="row-desc">FastAPI, SQLAlchemy Async, Alembic, OpenAPI 3.1, RFC 9457</span>
          </div>
          <div className="grouped-row">
            <strong>Persistence Parity</strong>
            <span className="row-desc">SQLite (portable) and PostgreSQL (production) via shared SQL layer</span>
          </div>
          <div className="grouped-row">
            <strong>Cache &amp; Quotas</strong>
            <span className="row-desc">In-memory dev adapter and Redis production adapter</span>
          </div>
          <div className="grouped-row">
            <strong>Console (apps/console)</strong>
            <span className="row-desc">Next.js 16 App Router, React 19, Samsung One UI Design System</span>
          </div>
          <div className="grouped-row">
            <strong>AI Engine (Phase 7)</strong>
            <span className="row-desc">Provider abstraction, SSE streaming, immutable prompt vault, redacted logs</span>
          </div>
        </div>
      </article>
    </div>
  );
}
