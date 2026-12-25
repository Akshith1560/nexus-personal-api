"use client";

import Link from "next/link";
import { Plug } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader, StatusPill } from "../../../components/StateViews";

export default function AiIntegrationsPage() {
  const { metrics } = useNexus();
  const connectors = [
    { name: "FastAPI Core Persistence", status: metrics ? "active" : "locked", detail: metrics ? `${metrics.storage_mode} storage · ${metrics.cache_mode} cache` : "Authenticate to inspect" },
    { name: "Local Ollama / OpenAI Adapter", status: metrics?.ai_configured ? "active" : "not_configured", detail: "Configure AI_PROVIDER and credentials on backend" },
    { name: "GitHub / Google Workspace Connectors", status: "not_configured", detail: "Requires explicit OAuth credentials and owner authorization" },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="AI & Automation"
        title="Integrations & Connectors"
        description="Honest live status of connected backend adapters and external connector authorization."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "AI Studio", href: "/ai" },
          { label: "Integrations" },
        ]}
      />
      <AuthGate scopeHint="system:read">
        <article className="focus-block">
          <h2>
            <Plug aria-hidden /> Connector Registry
          </h2>
          <div className="grouped-list">
            {connectors.map((c) => (
              <div className="grouped-row" key={c.name}>
                <div>
                  <strong>{c.name}</strong>
                  <div className="muted-copy">{c.detail}</div>
                </div>
                <div style={{ marginLeft: "auto" }}>
                  <StatusPill
                    tone={c.status === "active" ? "ok" : "neutral"}
                    label={c.status}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="row">
            <Link className="btn" href="/settings/connectivity">
              Backend Connectivity
            </Link>
          </div>
        </article>
      </AuthGate>
    </div>
  );
}
