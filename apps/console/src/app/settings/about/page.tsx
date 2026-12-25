"use client";

import Link from "next/link";
import { useNexus } from "../../../lib/nexus-context";
import { PageHeader } from "../../../components/StateViews";

export default function SettingsAboutPage() {
  const { metrics, apiBase, connectionState } = useNexus();
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Settings"
        title="About NEXUS"
        description="Privacy-first Personal API & Intelligence Operating Platform."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Settings", href: "/settings" },
          { label: "About" },
        ]}
      />
      <article className="focus-block">
        <div className="grouped-list">
          <div className="grouped-row">
            <strong>Design System</strong>
            <span className="row-desc">Samsung One UI-inspired original NEXUS identity</span>
          </div>
          <div className="grouped-row">
            <strong>Console Architecture</strong>
            <span className="row-desc">Next.js 16 App Router · React 19 · Live-First</span>
          </div>
          <div className="grouped-row">
            <strong>Backend API</strong>
            <span className="row-desc">
              {metrics ? `FastAPI Core v${metrics.version}` : connectionState} ({apiBase || "unconfigured"})
            </span>
          </div>
          <div className="grouped-row">
            <strong>Cost Constraint</strong>
            <span className="row-desc">$0 expenditure ceiling · Zero-card portable stack</span>
          </div>
        </div>
        <div className="row">
          <Link className="btn" href="/docs/architecture">
            View Architecture Docs
          </Link>
        </div>
      </article>
    </div>
  );
}
