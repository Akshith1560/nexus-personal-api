"use client";

import { useEffect, useState } from "react";
import { Copy, KeyRound, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useNexus } from "../../lib/nexus-context";
import { AuthGate, PageHeader, StatusPill } from "../../components/StateViews";

type ApiKeyRecord = {
  id: string;
  name: string;
  key_prefix: string;
  scopes?: string[];
  expires_at?: string | null;
  last_used_at?: string | null;
  revoked_at?: string | null;
};

const SCOPE_PRESETS = [
  { label: "Profile edits", value: "profile:write" },
  { label: "Catalog writes", value: "catalog:write" },
  { label: "Read Personal Hub", value: "hub:read" },
  { label: "Read & edit Personal Hub", value: "hub:read,hub:write" },
  { label: "AI execution & System read", value: "ai:exec,system:read" },
  { label: "Full Personal Hub + AI + System", value: "hub:read,hub:write,ai:exec,system:read" },
];

export default function ApiKeysPage() {
  const { apiFetch, apiKey } = useNexus();
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState(SCOPE_PRESETS[0].value);
  const [freshKey, setFreshKey] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function loadKeys() {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<ApiKeyRecord[]>("/v1/auth/keys", {
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Failed to load API keys.");
        return;
      }
      setKeys(Array.isArray(res.data) ? res.data : []);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (apiKey) void loadKeys();
  }, [apiKey]);

  async function createKey(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<{ id: string; key: string }>(
        "/v1/auth/keys",
        {
          method: "POST",
          requireKey: true,
          body: {
            name: name.trim(),
            scopes: scopes.split(",").map((s) => s.trim()).filter(Boolean),
          },
        },
      );
      if (!res.ok || !res.data) {
        setError(res.error || "Could not create API key.");
        return;
      }
      setFreshKey(res.data.key);
      setName("");
      await loadKeys();
    } finally {
      setBusy(false);
    }
  }

  async function revokeKey(k: ApiKeyRecord) {
    if (!confirm(`Revoke API key "${k.name}"? This immediately invalidates its access.`)) {
      return;
    }
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch(`/v1/auth/keys/${k.id}`, {
        method: "DELETE",
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Failed to revoke key.");
        return;
      }
      setFreshKey("");
      await loadKeys();
    } finally {
      setBusy(false);
    }
  }

  const filtered = keys.filter((k) =>
    `${k.name} ${k.key_prefix} ${(k.scopes || []).join(" ")}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Access Control"
        title="API Keys"
        description="Issue least-privilege scoped API keys and revoke compromised credentials immediately. Raw secrets are shown once at creation."
        breadcrumbs={[{ label: "Overview", href: "/" }, { label: "API Keys" }]}
        actions={
          <button
            type="button"
            className="btn"
            disabled={busy || !apiKey}
            onClick={() => void loadKeys()}
          >
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      <AuthGate scopeHint="auth:manage (master key)">
        <article className="focus-block">
          <h2>
            <Plus aria-hidden /> Create Scoped Key
          </h2>
          <form className="form-stack" onSubmit={(e) => void createKey(e)}>
            <div className="two-col-grid">
              <label>
                Key Name
                <input
                  aria-label="Key name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. mobile-hub-reader"
                  maxLength={100}
                  required
                />
              </label>
              <label>
                Permission Preset
                <select
                  aria-label="Key permissions"
                  value={scopes}
                  onChange={(e) => setScopes(e.target.value)}
                >
                  {SCOPE_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label} ({p.value})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="row">
              <button className="btn primary" type="submit" disabled={busy}>
                <KeyRound aria-hidden /> Create Scoped Key
              </button>
            </div>
          </form>

          {freshKey && (
            <div className="state-banner state-warning" role="status">
              <div>
                <strong>Copy this raw API key now — it will never be shown again:</strong>
                <pre>{freshKey}</pre>
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => void navigator.clipboard?.writeText(freshKey)}
              >
                <Copy aria-hidden /> Copy
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="inline-error">
              {error}
            </p>
          )}
        </article>

        <article className="focus-block">
          <div className="card-head">
            <h2>Issued Keys ({filtered.length})</h2>
            <input
              type="search"
              aria-label="Search API keys"
              placeholder="Filter by name, prefix, or scope..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ maxWidth: 280 }}
            />
          </div>

          {filtered.length === 0 ? (
            <p className="muted-copy">No API keys match this view.</p>
          ) : (
            <div className="grouped-list">
              {filtered.map((k) => (
                <div className="grouped-row" key={k.id}>
                  <div>
                    <strong>{k.name}</strong>{" "}
                    <code>{k.key_prefix}…</code>
                    <div className="muted-copy">
                      Scopes: {(k.scopes || []).join(", ") || "—"}
                      {k.last_used_at ? ` · Last used: ${k.last_used_at}` : ""}
                    </div>
                  </div>
                  <div className="row" style={{ marginLeft: "auto" }}>
                    <StatusPill
                      tone={k.revoked_at ? "danger" : "ok"}
                      label={k.revoked_at ? "Revoked" : "Active"}
                    />
                    {!k.revoked_at && (
                      <button
                        type="button"
                        className="btn"
                        aria-label={`Revoke ${k.name}`}
                        disabled={busy}
                        onClick={() => void revokeKey(k)}
                      >
                        <Trash2 aria-hidden /> Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </AuthGate>
    </div>
  );
}
