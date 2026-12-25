"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronRight,
  KeyRound,
  Layers,
  LayoutGrid,
  Menu,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import { useNexus } from "../lib/nexus-context";
import { ROUTE_GROUPS, ROUTES, type RouteGroupId } from "../lib/routes";
import { NexusEmblemSvg } from "../app/art";
import { QuickControlPanel } from "./QuickControlPanel";
import { ConnectionBanner, StatusPill } from "./StateViews";

const GROUP_ICONS: Record<RouteGroupId, React.ComponentType<{ "aria-hidden"?: boolean }>> = {
  main: LayoutGrid,
  hub: Bookmark,
  ai: Sparkles,
  system: Shield,
  settings: Settings,
  docs: BookOpen,
};

const MOBILE_PRIMARY = [
  { href: "/", label: "Overview", icon: LayoutGrid },
  { href: "/hub", label: "Hub", icon: Bookmark },
  { href: "/ai", label: "AI", icon: Sparkles },
  { href: "/catalog", label: "Catalog", icon: Layers },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const {
    resolvedTheme,
    accent,
    density,
    reducedMotion,
    connectionState,
    health,
    setQuickControlOpen,
    jumpOpen,
    setJumpOpen,
  } = useNexus();

  const [expanded, setExpanded] = useState<Record<RouteGroupId, boolean>>({
    main: true,
    hub: true,
    ai: true,
    system: false,
    settings: false,
    docs: false,
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [jumpQuery, setJumpQuery] = useState("");

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  }

  const connBadge =
    connectionState === "connected"
      ? {
          tone: health.readiness === "ok" ? ("ok" as const) : ("warn" as const),
          label:
            health.readiness === "ok"
              ? `Live · ${health.latencyMs ?? "—"} ms`
              : "Degraded",
        }
      : connectionState === "connecting"
        ? { tone: "neutral" as const, label: "Connecting" }
        : connectionState === "unconfigured"
          ? { tone: "warn" as const, label: "Setup required" }
          : { tone: "danger" as const, label: "Disconnected" };

  const filteredJump = ROUTES.filter((r) =>
    `${r.label} ${r.href} ${r.description}`
      .toLowerCase()
      .includes(jumpQuery.trim().toLowerCase()),
  );

  return (
    <div
      className="nexus-shell"
      data-theme={resolvedTheme}
      data-accent={accent}
      data-density={density}
      data-motion={reducedMotion ? "reduced" : "normal"}
    >
      {/* Top Bar — Balanced One UI header, NO visible K element */}
      <header className="nexus-topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <Link href="/" className="brand-link" aria-label="NEXUS Overview">
              <span className="brand-emblem" aria-hidden="true">
                <NexusEmblemSvg size={28} />
              </span>
              <span className="brand-text">NEXUS</span>
            </Link>
            <Link href="/system/health" className="topbar-status-link">
              <StatusPill tone={connBadge.tone} label={connBadge.label} />
            </Link>
          </div>

          <nav className="topbar-nav" aria-label="Primary navigation">
            {[
              { href: "/", label: "Overview", icon: LayoutGrid },
              { href: "/playground", label: "Playground", icon: Terminal },
              { href: "/api-keys", label: "API Keys", icon: KeyRound },
              { href: "/catalog", label: "Catalog", icon: Layers },
              { href: "/hub", label: "Hub", icon: Bookmark },
              { href: "/ai", label: "AI", icon: Sparkles },
            ].map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-pill ${active ? "active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon aria-hidden />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="topbar-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label="Search destinations"
              onClick={() => setJumpOpen(true)}
            >
              <Search aria-hidden />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Quick Control Centre"
              onClick={() => setQuickControlOpen(true)}
            >
              <SlidersHorizontal aria-hidden />
            </button>
            <Link
              href="/settings"
              className={`icon-btn ${isActive("/settings") ? "active" : ""}`}
              aria-label="Settings"
            >
              <Settings aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <div className="nexus-body">
        {/* Adaptive Desktop / Tablet Sidebar Navigation Rail */}
        <aside className="nexus-sidebar" aria-label="Workspace navigation">
          {ROUTE_GROUPS.map((group) => {
            const Icon = GROUP_ICONS[group.id];
            const items = ROUTES.filter((r) => r.group === group.id);
            const isOpen = expanded[group.id];
            return (
              <div className="sidebar-group" key={group.id}>
                <button
                  type="button"
                  className="sidebar-group-btn"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setExpanded((prev) => ({
                      ...prev,
                      [group.id]: !prev[group.id],
                    }))
                  }
                >
                  <span className="sidebar-group-title">
                    <Icon aria-hidden />
                    {group.label}
                  </span>
                  {isOpen ? (
                    <ChevronDown aria-hidden />
                  ) : (
                    <ChevronRight aria-hidden />
                  )}
                </button>
                {isOpen && (
                  <ul className="sidebar-list">
                    {items.map((item) => {
                      const active =
                        item.href === "/"
                          ? pathname === "/"
                          : pathname === item.href;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            className={`sidebar-link ${active ? "active" : ""}`}
                            aria-current={active ? "page" : undefined}
                          >
                            {item.shortLabel || item.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </aside>

        {/* Main Content Surface */}
        <main id="main" className="nexus-main">
          <ConnectionBanner />
          {children}

          {/* Structured Multi-Column Footer — Every link is a real Next.js route */}
          <footer className="site-footer">
            <div className="footer-grid">
              <div className="footer-col">
                <h3>Platform</h3>
                <ul>
                  <li><Link href="/">Overview</Link></li>
                  <li><Link href="/playground">API Playground</Link></li>
                  <li><Link href="/catalog">Catalog</Link></li>
                  <li><Link href="/ai">AI Studio</Link></li>
                </ul>
              </div>
              <div className="footer-col">
                <h3>Personal Hub</h3>
                <ul>
                  <li><Link href="/hub/bookmarks">Bookmarks</Link></li>
                  <li><Link href="/hub/notes">Notes</Link></li>
                  <li><Link href="/hub/habits">Habits</Link></li>
                  <li><Link href="/hub/expenses">Expenses</Link></li>
                  <li><Link href="/hub/transfer">JSON &amp; CSV Transfer</Link></li>
                </ul>
              </div>
              <div className="footer-col">
                <h3>System &amp; Security</h3>
                <ul>
                  <li><Link href="/api-keys">Scoped API Keys</Link></li>
                  <li><Link href="/system/health">Health &amp; Readiness</Link></li>
                  <li><Link href="/system/backups">Backups &amp; Recovery</Link></li>
                  <li><Link href="/security/audit">Audit Log</Link></li>
                </ul>
              </div>
              <div className="footer-col">
                <h3>Settings &amp; Docs</h3>
                <ul>
                  <li><Link href="/settings/connectivity">Connectivity</Link></li>
                  <li><Link href="/settings/appearance">Appearance</Link></li>
                  <li><Link href="/docs/api">OpenAPI Reference</Link></li>
                  <li><Link href="/docs/architecture">Architecture</Link></li>
                </ul>
              </div>
            </div>
            <div className="footer-bottom">
              <span>NEXUS Personal API · Samsung One UI Edition</span>
              <span>
                <Activity aria-hidden className="inline-icon" /> Live-first · Zero
                credentials in browser storage
              </span>
            </div>
          </footer>
        </main>
      </div>

      {/* Mobile One UI Bottom Navigation Dock */}
      <nav className="mobile-dock" aria-label="Mobile navigation">
        {MOBILE_PRIMARY.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`dock-item ${active ? "active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <Icon aria-hidden />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={`dock-item ${mobileMenuOpen ? "active" : ""}`}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen(true)}
        >
          <Menu aria-hidden />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Bottom Sheet for all secondary routes */}
      {mobileMenuOpen && (
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="All destinations"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="bottom-sheet">
            <div className="quick-panel-head">
              <div>
                <small className="eyebrow">Navigation</small>
                <h2>All Destinations</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X aria-hidden />
              </button>
            </div>
            <div className="sheet-groups">
              {ROUTE_GROUPS.map((group) => (
                <div key={group.id} className="sheet-group">
                  <h3>{group.label}</h3>
                  <div className="chip-row">
                    {ROUTES.filter((r) => r.group === group.id).map((r) => (
                      <Link
                        key={r.href}
                        href={r.href}
                        className={`chip ${pathname === r.href ? "active" : ""}`}
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        {r.shortLabel || r.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Jump Search Dialog (accessible via Search button or Cmd/Ctrl+K) */}
      {jumpOpen && (
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Quick navigation search"
          onClick={(e) => {
            if (e.target === e.currentTarget) setJumpOpen(false);
          }}
        >
          <div className="quick-panel">
            <div className="quick-panel-head">
              <h2>Jump to destination</h2>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close search"
                onClick={() => setJumpOpen(false)}
              >
                <X aria-hidden />
              </button>
            </div>
            <input
              type="search"
              autoFocus
              aria-label="Filter pages"
              placeholder="Search routes (e.g. bookmarks, health, prompts, backups)..."
              value={jumpQuery}
              onChange={(e) => setJumpQuery(e.target.value)}
            />
            <div className="jump-results">
              {filteredJump.map((r) => (
                <Link
                  key={r.href}
                  href={r.href}
                  className="jump-item"
                  onClick={() => {
                    setJumpOpen(false);
                    setJumpQuery("");
                  }}
                >
                  <div>
                    <strong>{r.label}</strong>
                    <span>{r.description}</span>
                  </div>
                  <code>{r.href}</code>
                </Link>
              ))}
              {filteredJump.length === 0 && (
                <p className="muted-copy">No matching routes.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <QuickControlPanel />
    </div>
  );
}
