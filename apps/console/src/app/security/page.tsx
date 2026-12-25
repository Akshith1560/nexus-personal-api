"use client";

import Link from "next/link";
import { ChevronRight, KeyRound, Shield, ShieldAlert } from "lucide-react";
import { useNexus } from "../../lib/nexus-context";
import { PageHeader, StatusPill } from "../../components/StateViews";

export default function SecurityOverviewPage() {
  const { apiKey, clearCredentials } = useNexus();
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Security Posture"
        title="Security Center"
        description="Inspect active session credentials, enforce least-privilege API scopes, and review redacted audit logs."
        breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Security" }]}
      />
      <div className="three-col-grid">
        <article className="focus-block">
          <div className="card-head">
            <h2>
              <Shield aria-hidden /> Browser Credential Storage
            </h2>
            <StatusPill tone="ok" label="Memory Only" />
          </div>
          <p className="muted-copy">
            Your API key is held exclusively in React tab memory ({apiKey ? "active in this tab" : "not set"})
            and never written to localStorage, cookies, or frontend bundles.
          </p>
          {apiKey && (
            <button type="button" className="btn" onClick={clearCredentials}>
              Clear Tab Credentials
            </button>
          )}
        </article>

        <article className="focus-block">
          <div className="card-head">
            <h2>
              <KeyRound aria-hidden /> Sessions &amp; Tokens
            </h2>
          </div>
          <p className="muted-copy">
            Review issued API keys and revoke JWT refresh tokens immediately.
          </p>
          <Link className="card-link" href="/security/sessions">
            Manage Sessions <ChevronRight aria-hidden />
          </Link>
        </article>

        <article className="focus-block">
          <div className="card-head">
            <h2>
              <ShieldAlert aria-hidden /> Audit Log
            </h2>
          </div>
          <p className="muted-copy">
            Filter live, redacted security and mutation events from /v1/system/audit.
          </p>
          <Link className="card-link" href="/security/audit">
            Open Audit Log <ChevronRight aria-hidden />
          </Link>
        </article>
      </div>
    </div>
  );
}
