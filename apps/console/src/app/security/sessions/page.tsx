"use client";

import Link from "next/link";
import { useState } from "react";
import { KeyRound, LogOut } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";

export default function SecuritySessionsPage() {
  const { apiFetch, clearCredentials } = useNexus();
  const [refreshToken, setRefreshToken] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function revokeToken(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStatusMsg("");
    setBusy(true);
    try {
      const res = await apiFetch("/v1/auth/revoke", {
        method: "POST",
        requireKey: true,
        body: { refresh_token: refreshToken.trim() },
      });
      if (!res.ok) {
        setError(res.error || "Token revocation failed.");
        return;
      }
      setRefreshToken("");
      setStatusMsg("Refresh token family revoked.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Security Center"
        title="Sessions & Tokens"
        description="Revoke JWT refresh tokens and clear active tab credentials."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Security", href: "/security" },
          { label: "Sessions" },
        ]}
      />

      <AuthGate scopeHint="auth:manage">
        <article className="focus-block">
          <h2>
            <KeyRound aria-hidden /> Revoke Refresh Token
          </h2>
          <form className="form-stack" onSubmit={(e) => void revokeToken(e)}>
            <label>
              Refresh Token
              <input
                type="password"
                autoComplete="off"
                value={refreshToken}
                onChange={(e) => setRefreshToken(e.target.value)}
                placeholder="Paste refresh token to invalidate..."
                required
              />
            </label>
            <div className="row">
              <button className="btn primary" type="submit" disabled={busy}>
                Revoke Token
              </button>
              <button type="button" className="btn" onClick={clearCredentials}>
                <LogOut aria-hidden /> Lock This Browser Tab
              </button>
              <Link className="btn" href="/api-keys">
                Manage Scoped API Keys
              </Link>
            </div>
          </form>
          {statusMsg && <p className="muted-copy">{statusMsg}</p>}
          {error && <p role="alert" className="inline-error">{error}</p>}
        </article>
      </AuthGate>
    </div>
  );
}
