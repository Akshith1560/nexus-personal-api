"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";

export default function SystemRecoveryPage() {
  const { metrics } = useNexus();
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="System Center"
        title="Recovery Procedures"
        description="Safe, isolated backup restoration steps. Destructive recovery never runs automatically against live personal records."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "System", href: "/system" },
          { label: "Recovery" },
        ]}
      />
      <AuthGate scopeHint="system:read">
        <article className="focus-block">
          <h2>
            <RotateCcw aria-hidden /> Verified Recovery Runbook
          </h2>
          <p className="muted-copy">
            Current storage mode: <strong>{metrics?.storage_mode || "unknown"}</strong>. Always
            verify checksums and restore into an isolated database instance first before swapping
            live credentials.
          </p>
          <pre>{`# 1. Verify Alembic schema head before restore
cd apps/core
uv run alembic upgrade head

# 2. Run synthetic isolated SQLite & PostgreSQL recovery test suite
uv run pytest tests/test_recovery.py -q`}</pre>
          <div className="row">
            <Link className="btn" href="/system/backups">
              Backup Status
            </Link>
            <Link className="btn" href="/system/health">
              Verify /ready Probe
            </Link>
          </div>
        </article>
      </AuthGate>
    </div>
  );
}
