"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  Box,
  Contrast,
  Moon,
  Palette,
  Radio,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import {
  useNexus,
  type AccentPalette,
  type DensityMode,
  type ThemeMode,
} from "../lib/nexus-context";

const PRESENCE_STATES = [
  "online",
  "coding",
  "building",
  "gaming",
  "listening",
  "away",
  "offline",
];

export function QuickControlPanel() {
  const {
    quickControlOpen,
    setQuickControlOpen,
    theme,
    setTheme,
    accent,
    setAccent,
    density,
    setDensity,
    reducedMotion,
    setReducedMotion,
    enable3D,
    setEnable3D,
    presence,
    updatePresence,
    apiKey,
    connectionState,
    health,
    busy,
    refreshAll,
  } = useNexus();
  const [presenceError, setPresenceError] = useState("");
  const [savingPresence, setSavingPresence] = useState(false);

  if (!quickControlOpen) return null;

  async function handlePresence(state: string) {
    setPresenceError("");
    setSavingPresence(true);
    try {
      await updatePresence(state);
    } catch (e) {
      setPresenceError(
        e instanceof Error ? e.message : "Failed to update presence.",
      );
    } finally {
      setSavingPresence(false);
    }
  }

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Control Centre"
      onClick={(e) => {
        if (e.target === e.currentTarget) setQuickControlOpen(false);
      }}
    >
      <div className="quick-panel">
        <div className="quick-panel-head">
          <div>
            <small className="eyebrow">One UI Quick Controls</small>
            <h2>Control Centre</h2>
          </div>
          <button
            className="icon-btn"
            aria-label="Close quick controls"
            onClick={() => setQuickControlOpen(false)}
          >
            <X aria-hidden />
          </button>
        </div>

        <div className="quick-tiles">
          <button
            className={`quick-tile ${theme === "dark" ? "active" : ""}`}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? <Moon aria-hidden /> : <Sun aria-hidden />}
            <span>{theme === "dark" ? "Dark Mode" : "Light Mode"}</span>
          </button>

          <button
            className={`quick-tile ${theme === "contrast" ? "active" : ""}`}
            onClick={() =>
              setTheme(theme === "contrast" ? "system" : "contrast")
            }
          >
            <Contrast aria-hidden />
            <span>High Contrast</span>
          </button>

          <button
            className={`quick-tile ${reducedMotion ? "active" : ""}`}
            onClick={() => setReducedMotion(!reducedMotion)}
          >
            <Sparkles aria-hidden />
            <span>{reducedMotion ? "Motion Reduced" : "Full Motion"}</span>
          </button>

          <button
            className={`quick-tile ${enable3D ? "active" : ""}`}
            onClick={() => setEnable3D(!enable3D)}
          >
            <Box aria-hidden />
            <span>{enable3D ? "3D Emblem On" : "Static Emblem"}</span>
          </button>

          <button
            className={`quick-tile ${density === "compact" ? "active" : ""}`}
            onClick={() =>
              setDensity(density === "compact" ? "comfortable" : "compact")
            }
          >
            <SlidersHorizontal aria-hidden />
            <span>{density === "compact" ? "Compact" : "Comfortable"}</span>
          </button>

          <button
            className="quick-tile"
            disabled={busy}
            onClick={() => void refreshAll()}
          >
            <RefreshCw aria-hidden />
            <span>{busy ? "Refreshing..." : "Sync Health"}</span>
          </button>
        </div>

        <div className="quick-section">
          <label className="quick-label">
            <Palette aria-hidden /> Theme &amp; Accent
          </label>
          <div className="segmented">
            {(["system", "light", "dark", "contrast"] as ThemeMode[]).map(
              (m) => (
                <button
                  key={m}
                  aria-pressed={theme === m}
                  onClick={() => setTheme(m)}
                >
                  {m}
                </button>
              ),
            )}
          </div>
          <div className="segmented">
            {(["cobalt", "violet", "emerald", "graphite"] as AccentPalette[]).map(
              (a) => (
                <button
                  key={a}
                  aria-pressed={accent === a}
                  onClick={() => setAccent(a)}
                >
                  {a}
                </button>
              ),
            )}
          </div>
        </div>

        <div className="quick-section">
          <label className="quick-label">
            <Radio aria-hidden /> Live Presence{" "}
            <span className="muted-inline">
              ({presence ?? "not loaded"})
            </span>
          </label>
          {apiKey && connectionState === "connected" ? (
            <div className="chip-row">
              {PRESENCE_STATES.map((s) => (
                <button
                  key={s}
                  className={`chip ${presence === s ? "active" : ""}`}
                  disabled={savingPresence}
                  onClick={() => void handlePresence(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          ) : (
            <p className="muted-copy">
              Connect a live backend and scoped API key (<code>profile:write</code>) to update
              presence.
            </p>
          )}
          {presenceError && (
            <p role="alert" className="inline-error">
              {presenceError}
            </p>
          )}
        </div>

        <div className="quick-footer">
          <div className="quick-status">
            <Activity aria-hidden />
            <span>
              {connectionState === "connected"
                ? `Live · ${health.latencyMs ?? "—"} ms`
                : connectionState === "unconfigured"
                  ? "Backend unconfigured"
                  : "Backend disconnected"}
            </span>
          </div>
          <Link
            className="btn"
            href="/settings"
            onClick={() => setQuickControlOpen(false)}
          >
            All settings
          </Link>
        </div>
      </div>
    </div>
  );
}
