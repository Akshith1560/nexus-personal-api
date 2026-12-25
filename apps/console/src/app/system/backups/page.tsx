"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HardDriveDownload, RefreshCw } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader, StatusPill } from "../../../components/StateViews";

type BackupStatus = {
  storage_mode: string;
  persistent: boolean;
  total_records: number;
  export_formats: string[];
  export_endpoint: string;
  recovery_note: string;
};

export default function SystemBackupsPage() {
  const { apiFetch, apiKey } = useNexus();
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<BackupStatus>("/v1/system/backup/status", {
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Unable to fetch backup status.");
        return;
      }
      setStatus(res.data);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (apiKey) void load();
  }, [apiKey]);

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="System Center"
        title="Backups & Data Portability"
        description="Live storage persistence verification from /v1/system/backup/status and direct Hub export tools."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "System", href: "/system" },
          { label: "Backups" },
        ]}
        actions={
          <button type="button" className="btn" disabled={busy || !apiKey} onClick={() => void load()}>
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      <AuthGate scopeHint="system:read">
        {error && <p role="alert" className="inline-error">{error}</p>}
        {status && (
          <article className="focus-block">
            <div className="card-head">
              <h2>
                <HardDriveDownload aria-hidden /> Storage: {status.storage_mode}
              </h2>
              <StatusPill
                tone={status.persistent ? "ok" : "warn"}
                label={status.persistent ? "Persistent Storage" : "Ephemeral Memory Mode"}
              />
            </div>
            <p className="muted-copy">{status.recovery_note}</p>
            <div className="mini-stats">
              <span><strong>{status.total_records}</strong> Total Active Records</span>
              <span><strong>{status.export_formats.join(", ").toUpperCase()}</strong> Export Formats</span>
            </div>
            <div className="row">
              <Link className="btn primary" href="/hub/transfer">
                Open Hub JSON / CSV Export
              </Link>
              <Link className="btn" href="/system/recovery">
                Recovery Procedures
              </Link>
            </div>
          </article>
        )}
      </AuthGate>
    </div>
  );
}
