"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { PageHeader } from "../../../components/StateViews";

export default function SettingsPrivacyPage() {
  const { apiKey, clearCredentials } = useNexus();
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Settings"
        title="Privacy Controls"
        description="NEXUS is owner-controlled and private-by-default. Manage credential exposure and data portability."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Settings", href: "/settings" },
          { label: "Privacy" },
        ]}
      />
      <article className="focus-block">
        <h2>
          <Lock aria-hidden /> Data Isolation Guarantees
        </h2>
        <div className="grouped-list">
          <div className="grouped-row">
            <strong>Public Endpoints</strong>
            <span className="row-desc">/health, /ready, /v1/profile, public /v1/catalog</span>
          </div>
          <div className="grouped-row">
            <strong>Private-by-Default Collections</strong>
            <span className="row-desc">/v1/hub/*, /v1/ai/*, /v1/system/*, /v1/auth/*</span>
          </div>
          <div className="grouped-row">
            <strong>Redacted Logging</strong>
            <span className="row-desc">AI prompts, completions, and raw API keys are never logged</span>
          </div>
        </div>
        <div className="row">
          {apiKey && (
            <button type="button" className="btn primary" onClick={clearCredentials}>
              Clear Active Session Key
            </button>
          )}
          <Link className="btn" href="/hub/transfer">
            Export Personal Data
          </Link>
        </div>
      </article>
    </div>
  );
}
