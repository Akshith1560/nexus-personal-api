"use client";

import { useState } from "react";
import { KeyRound, Plug, RefreshCw, Trash2 } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { PageHeader, StatusPill } from "../../../components/StateViews";

export default function SettingsConnectivityPage() {
  const {
    apiBase,
    setApiBase,
    apiKey,
    setApiKey,
    clearCredentials,
    connectionState,
    health,
    busy,
    refreshAll,
  } = useNexus();
  const [urlDraft, setUrlDraft] = useState(apiBase);
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [savedNote, setSavedNote] = useState("");

  function saveUrl(e: React.FormEvent) {
    e.preventDefault();
    setApiBase(urlDraft);
    setSavedNote("Backend URL saved. Testing live /health and /ready...");
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Settings"
        title="Backend Connectivity"
        description="Connect this console directly to your live FastAPI backend. No administrative secrets are stored in localStorage or frontend bundles."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Settings", href: "/settings" },
          { label: "Connectivity" },
        ]}
      />

      <article className="focus-block">
        <div className="card-head">
          <h2>
            <Plug aria-hidden /> Live API Origin
          </h2>
          <StatusPill
            tone={
              connectionState === "connected"
                ? "ok"
                : connectionState === "disconnected"
                  ? "danger"
                  : "warn"
            }
            label={connectionState}
          />
        </div>
        <form className="form-stack" onSubmit={saveUrl}>
          <label>
            NEXUS FastAPI Base URL (Production default: NEXT_PUBLIC_API_URL)
            <input
              type="url"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="http://127.0.0.1:8000 or https://your-api.onrender.com"
            />
          </label>
          <div className="row">
            <button className="btn primary" type="submit">
              Save &amp; Connect
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => void refreshAll()}
            >
              <RefreshCw aria-hidden /> Test /health &amp; /ready
            </button>
          </div>
        </form>
        {savedNote && <p className="muted-copy">{savedNote}</p>}
        {health.latencyMs !== null && (
          <p className="muted-copy">
            Last verified latency: <strong>{health.latencyMs} ms</strong>
          </p>
        )}
      </article>

      <article className="focus-block">
        <h2>
          <KeyRound aria-hidden /> Session API Key (Tab Memory Only)
        </h2>
        <p className="muted-copy">
          Your scoped API key is held strictly in React state for this browser tab and cleared
          automatically on tab close or manual lock.
        </p>
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            setApiKey(keyDraft);
          }}
        >
          <label>
            X-API-Key
            <input
              type="password"
              autoComplete="off"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="Paste scoped API key..."
            />
          </label>
          <div className="row">
            <button className="btn primary" type="submit">
              Apply Key to Tab Session
            </button>
            {apiKey && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  clearCredentials();
                  setKeyDraft("");
                }}
              >
                <Trash2 aria-hidden /> Clear Key
              </button>
            )}
          </div>
        </form>
      </article>
    </div>
  );
}
