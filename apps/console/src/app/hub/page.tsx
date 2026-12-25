"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  Bookmark,
  CalendarCheck,
  ChevronRight,
  NotebookPen,
  Trash2,
  Wallet,
} from "lucide-react";
import { useNexus } from "../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../components/StateViews";

export default function HubOverviewPage() {
  const { metrics } = useNexus();

  const cards = [
    {
      href: "/hub/bookmarks",
      title: "Bookmarks",
      icon: Bookmark,
      count: metrics ? `${metrics.counts.bookmarks} saved` : "Private collection",
      desc: "Saved links, favorites, read state, and opt-in metadata reads.",
    },
    {
      href: "/hub/notes",
      title: "Notes",
      icon: NotebookPen,
      count: metrics ? `${metrics.counts.notes} notes` : "Versioned Markdown",
      desc: "Private Markdown notes with immutable revision history.",
    },
    {
      href: "/hub/habits",
      title: "Habits",
      icon: CalendarCheck,
      count: metrics ? `${metrics.counts.habits} habits` : "90-day heatmaps",
      desc: "Daily and weekly check-ins with streak calculations.",
    },
    {
      href: "/hub/expenses",
      title: "Expenses",
      icon: Wallet,
      count: metrics ? `${metrics.counts.expenses} records` : "Multi-currency",
      desc: "Integer minor-unit expenses and monthly currency summaries.",
    },
    {
      href: "/hub/transfer",
      title: "Transfer",
      icon: ArrowLeftRight,
      count: "JSON & CSV",
      desc: "Portable personal data exports and transactional imports.",
    },
    {
      href: "/hub/trash",
      title: "Trash & Restore",
      icon: Trash2,
      count: "Soft-deleted items",
      desc: "Inspect and restore soft-deleted Personal Hub bookmarks.",
    },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Private Workspace"
        title="Personal Hub"
        description="Owner-controlled personal knowledge, habits, expenses, and portable exports backed by your live database."
        breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Personal Hub" }]}
      />

      <AuthGate scopeHint="hub:read, hub:write">
        <div className="three-col-grid">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <article className="focus-block" key={c.href}>
                <div className="card-head">
                  <h2>
                    <Icon aria-hidden /> {c.title}
                  </h2>
                </div>
                <strong className="metric-val">{c.count}</strong>
                <p className="muted-copy">{c.desc}</p>
                <Link className="card-link" href={c.href}>
                  Open {c.title} <ChevronRight aria-hidden />
                </Link>
              </article>
            );
          })}
        </div>
      </AuthGate>
    </div>
  );
}
