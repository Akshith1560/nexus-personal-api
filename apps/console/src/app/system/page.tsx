"use client";

import Link from "next/link";
import {
  Activity,
  ChevronRight,
  Database,
  HardDriveDownload,
  HeartPulse,
  RotateCcw,
} from "lucide-react";
import { PageHeader } from "../../components/StateViews";

const SYSTEM_CARDS = [
  { href: "/system/health", title: "Health & Readiness", icon: HeartPulse, desc: "Separate /health process liveness and /ready dependency probes." },
  { href: "/system/metrics", title: "System Metrics", icon: Database, desc: "Live database row counts, measured uptime, and storage/cache adapters." },
  { href: "/system/activity", title: "Activity Feed", icon: Activity, desc: "Chronological redacted activity stream from /v1/system/audit." },
  { href: "/system/backups", title: "Backups", icon: HardDriveDownload, desc: "Persistence readiness check and portable JSON/CSV exports." },
  { href: "/system/recovery", title: "Recovery", icon: RotateCcw, desc: "Verified SQLite and PostgreSQL isolated recovery procedures." },
];

export default function SystemOverviewPage() {
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Operations"
        title="System Center"
        description="Real-time operational visibility into your NEXUS backend health, database counts, backups, and recovery."
        breadcrumbs={[{ label: "Overview", href: "/" }, { label: "System" }]}
      />
      <div className="three-col-grid">
        {SYSTEM_CARDS.map((c) => {
          const Icon = c.icon;
          return (
            <article className="focus-block" key={c.href}>
              <div className="card-head">
                <h2>
                  <Icon aria-hidden /> {c.title}
                </h2>
              </div>
              <p className="muted-copy">{c.desc}</p>
              <Link className="card-link" href={c.href}>
                Open {c.title} <ChevronRight aria-hidden />
              </Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
