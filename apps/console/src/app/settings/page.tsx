"use client";

import Link from "next/link";
import {
  Accessibility,
  ChevronRight,
  Info,
  Lock,
  Palette,
  Plug,
  User,
} from "lucide-react";
import { PageHeader } from "../../components/StateViews";

const SETTINGS_CARDS = [
  { href: "/settings/connectivity", title: "Connectivity", icon: Plug, desc: "Configure your live FastAPI backend URL and in-memory API key." },
  { href: "/settings/profile", title: "Profile & Presence", icon: User, desc: "Update public profile fields and live presence state." },
  { href: "/settings/appearance", title: "Appearance", icon: Palette, desc: "One UI theme, accent palette, layout density, and 3D emblem." },
  { href: "/settings/privacy", title: "Privacy", icon: Lock, desc: "Private-by-default isolation and instant credential clearing." },
  { href: "/settings/accessibility", title: "Accessibility", icon: Accessibility, desc: "High contrast, reduced motion, and keyboard navigation." },
  { href: "/settings/about", title: "About NEXUS", icon: Info, desc: "Runtime version, architecture, and zero-cost invariants." },
];

export default function SettingsOverviewPage() {
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Configuration"
        title="Settings"
        description="Manage live backend connectivity, One UI appearance, accessibility, privacy, and profile settings."
        breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Settings" }]}
      />
      <div className="three-col-grid">
        {SETTINGS_CARDS.map((c) => {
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
