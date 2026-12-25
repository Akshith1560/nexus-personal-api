"use client";

import { useEffect, useState } from "react";
import { Radio, Save } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";

const STATES = ["online", "coding", "building", "gaming", "listening", "away", "offline"];

export default function SettingsProfilePage() {
  const { apiFetch, presence, updatePresence, connectionState } = useNexus();
  const [displayName, setDisplayName] = useState("");
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (connectionState !== "connected") return;
    void apiFetch<{ display_name?: string; headline?: string; bio?: string }>(
      "/v1/profile",
    ).then((res) => {
      if (res.ok && res.data) {
        setDisplayName(res.data.display_name || "");
        setHeadline(res.data.headline || "");
        setBio(res.data.bio || "");
      }
    });
  }, [connectionState, apiFetch]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    setBusy(true);
    try {
      const res = await apiFetch("/v1/profile", {
        method: "PATCH",
        requireKey: true,
        body: {
          display_name: displayName.trim(),
          headline: headline.trim(),
          bio: bio.trim(),
        },
      });
      if (!res.ok) {
        setError(res.error || "Failed to update profile.");
        return;
      }
      setMsg("Profile updated on live backend.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Settings"
        title="Profile & Presence"
        description="Edit your public NEXUS profile fields and live presence state."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Settings", href: "/settings" },
          { label: "Profile" },
        ]}
      />
      <AuthGate scopeHint="profile:write">
        <article className="focus-block">
          <h2>
            <Radio aria-hidden /> Live Presence ({presence ?? "unknown"})
          </h2>
          <div className="chip-row">
            {STATES.map((s) => (
              <button
                key={s}
                type="button"
                className={`chip ${presence === s ? "active" : ""}`}
                onClick={() => void updatePresence(s).catch((e) => setError(String(e)))}
              >
                {s}
              </button>
            ))}
          </div>
        </article>

        <article className="focus-block">
          <h2>Public Profile Fields</h2>
          <form className="form-stack" onSubmit={(e) => void saveProfile(e)}>
            <label>
              Display Name
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </label>
            <label>
              Headline
              <input value={headline} onChange={(e) => setHeadline(e.target.value)} />
            </label>
            <label>
              Bio
              <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
            </label>
            <div className="row">
              <button className="btn primary" type="submit" disabled={busy}>
                <Save aria-hidden /> Save Profile
              </button>
              {msg && <span className="muted-copy">{msg}</span>}
            </div>
          </form>
          {error && <p role="alert" className="inline-error">{error}</p>}
        </article>
      </AuthGate>
    </div>
  );
}
