"use client";

import Link from "next/link";
import { Bot } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader, StatusPill } from "../../../components/StateViews";

export default function AiAgentsPage() {
  const { metrics } = useNexus();
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="AI & Automation"
        title="Agents & MCP Interoperability"
        description="Scoped capability boundaries for Model Context Protocol (MCP) tools and personal agents."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "AI Studio", href: "/ai" },
          { label: "Agents & MCP" },
        ]}
      />
      <AuthGate scopeHint="ai:exec, system:read">
        <article className="focus-block">
          <div className="card-head">
            <h2>
              <Bot aria-hidden /> Scoped Agent Boundaries
            </h2>
            <StatusPill
              tone={metrics?.ai_configured ? "ok" : "warn"}
              label={
                metrics?.ai_configured
                  ? "Live AI Ready"
                  : "Read-Only Scoped Mode"
              }
            />
          </div>
          <p className="muted-copy">
            NEXUS enforces least-privilege scopes per integration. Agents never receive
            arbitrary shell execution or unrestricted administrative credentials.
          </p>
          <div className="grouped-list">
            <div className="grouped-row">
              <strong>Read-Only Default</strong>
              <span className="row-desc">hub:read, system:read</span>
            </div>
            <div className="grouped-row">
              <strong>Explicit Write Scopes</strong>
              <span className="row-desc">hub:write, catalog:write, profile:write</span>
            </div>
            <div className="grouped-row">
              <strong>AI Execution Scope</strong>
              <span className="row-desc">ai:exec (rate-limited at 20 RPM)</span>
            </div>
          </div>
          <div className="row">
            <Link className="btn primary" href="/api-keys">
              Issue Scoped Agent Key
            </Link>
            <Link className="btn" href="/security/audit">
              View Tool &amp; AI Audit Log
            </Link>
          </div>
        </article>
      </AuthGate>
    </div>
  );
}
