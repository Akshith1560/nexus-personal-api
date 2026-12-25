"use client";

import { useEffect, useState } from "react";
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
  const [urlError, setUrlError] = useState("");

  // Sync draft when apiBase hydrates from non-secret localStorage preferences.
  useEffect(() => {
    if (apiBase) {
      setUrlDraft((prev) => (prev.trim() ? prev : apiBase));
    }
  }, [apiBase]);

  // Clear local key draft whenever the in-memory session key is cleared externally.
  useEffect(() => {
    if (!apiKey) {
      setKeyDraft("");
    }
  }, [apiKey]);

  function saveUrl(e: React.FormEvent) {
    e.preventDefault();
    setUrlError("");
    const trimmed = urlDraft.trim().replace(/\/$/, "");
    if (!trimmed) {
      setApiBase("");
      setSavedNote("Backend URL cleared.");
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        setUrlError("Enter an http:// or https:// backend URL.");
        return;
      }
    } catch {
      setUrlError("Enter a valid backend URL (e.g. http://127.0.0.1:8000).");
      return;
    }
    setUrlDraft(trimmed);
    setApiBase(trimmed);
    setSavedNote("Backend URL saved. Verifying live /health and /ready…");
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
        <form className="form-stack" onSubmit={saveUrl} noValidate>
          <label htmlFor="nexus-api-base-url">
            NEXUS FastAPI Base URL (Production default: NEXT_PUBLIC_API_URL)
          </label>
          <input
            id="nexus-api-base-url"
            name="apiBaseUrl"
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="http://127.0.0.1:8000 or https://your-api.onrender.com"
          />
          {urlError && (
            <p role="alert" className="inline-error">
              {urlError}
            </p>
          )}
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
        {savedNote && (
          <p role="status" className="muted-copy">
            {savedNote}
          </p>
        )}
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
          <label htmlFor="nexus-session-api-key">X-API-Key</label>
          <input
            id="nexus-session-api-key"
            name="apiKey"
            type="password"
            autoComplete="off"
            value={keyDraft}
            onChange={(e) => setKeyDraft(e.target.value)}
            placeholder="Paste scoped API key..."
          />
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
