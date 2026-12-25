"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  KeyRound,
  RefreshCw,
  Settings,
  WifiOff,
  ChevronRight,
} from "lucide-react";
import { useNexus } from "../lib/nexus-context";

export function PageHeader({
  eyebrow,
  title,
  description,
  breadcrumbs,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  breadcrumbs?: { label: string; href?: string }[];
  actions?: React.ReactNode;
}) {
  return (
    <div className="oneui-page-header">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          {breadcrumbs.map((b, idx) => (
            <span key={b.label} className="crumb">
              {idx > 0 && <ChevronRight className="crumb-sep" aria-hidden />}
              {b.href ? <Link href={b.href}>{b.label}</Link> : <span>{b.label}</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="oneui-header-row">
        <div>
          {eyebrow && <small className="eyebrow">{eyebrow}</small>}
          <h1 className="oneui-title">{title}</h1>
          {description && <p className="oneui-subtitle">{description}</p>}
        </div>
        {actions && <div className="row">{actions}</div>}
      </div>
    </div>
  );
}

export function ConnectionBanner() {
  const { connectionState, apiBase, health, busy, refreshAll, offline } =
    useNexus();

  if (offline) {
    return (
      <div className="state-banner state-warning" role="status">
        <WifiOff aria-hidden />
        <div>
          <strong>Browser offline</strong>
          <p>Network connection lost. Live requests will resume when connectivity returns.</p>
        </div>
      </div>
    );
  }

  if (connectionState === "unconfigured") {
    return (
      <div className="state-banner state-setup" role="status">
        <Settings aria-hidden />
        <div>
          <strong>Live backend setup required</strong>
          <p>
            <code>NEXT_PUBLIC_API_URL</code> is not set. NEXUS does not fall back to fake demo
            data in production. Connect your FastAPI backend to load live data.
          </p>
        </div>
        <Link className="btn primary" href="/settings/connectivity">
          Configure backend
        </Link>
      </div>
    );
  }

  if (connectionState === "disconnected") {
    return (
      <div className="state-banner state-danger" role="alert">
        <AlertTriangle aria-hidden />
        <div>
          <strong>Backend disconnected</strong>
          <p>
            Unable to reach <code>{apiBase}</code>. {health.error || "Check that the FastAPI service is running and CORS allows this origin."}
          </p>
        </div>
        <div className="row">
          <button className="btn" disabled={busy} onClick={() => void refreshAll()}>
            <RefreshCw aria-hidden /> Retry
          </button>
          <Link className="btn" href="/settings/connectivity">
            Connectivity
          </Link>
        </div>
      </div>
    );
  }

  return null;
}

export function AuthGate({
  scopeHint,
  children,
}: {
  scopeHint?: string;
  children: React.ReactNode;
}) {
  const { apiKey, setApiKey, connectionState } = useNexus();
  const [draft, setDraft] = useState("");

  if (connectionState === "unconfigured") {
    return (
      <article className="focus-block">
        <h2>Backend required</h2>
        <p>
          Configure your live NEXUS API origin first before authenticating private workspace
          endpoints.
        </p>
        <div className="row">
          <Link className="btn primary" href="/settings/connectivity">
            Open connectivity settings
          </Link>
        </div>
      </article>
    );
  }

  if (!apiKey) {
    return (
      <article className="focus-block auth-gate">
        <h2>
          <KeyRound aria-hidden /> Authorization required
        </h2>
        <p>
          Private NEXUS endpoints require a scoped API key. Your key is kept strictly in tab
          memory and never written to <code>localStorage</code> or frontend bundles.
          {scopeHint ? ` Required scope: ${scopeHint}.` : ""}
        </p>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) setApiKey(draft.trim());
          }}
        >
          <input
            type="password"
            autoComplete="off"
            aria-label="Scoped API key"
            placeholder="Paste scoped X-API-Key..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            required
          />
          <button className="btn primary" type="submit">
            Unlock workspace
          </button>
          <Link className="btn" href="/settings/connectivity">
            Connectivity settings
          </Link>
        </form>
      </article>
    );
  }

  return <>{children}</>;
}

export function StatusPill({
  tone,
  label,
}: {
  tone: "ok" | "warn" | "danger" | "neutral";
  label: string;
}) {
  return (
    <span className={`status-pill tone-${tone}`}>
      <i aria-hidden />
      {label}
    </span>
  );
}
