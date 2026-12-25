"use client";

import {
  useNexus,
  type AccentPalette,
  type DensityMode,
  type ThemeMode,
} from "../../../lib/nexus-context";
import { PageHeader } from "../../../components/StateViews";

export default function SettingsAppearancePage() {
  const {
    theme,
    setTheme,
    accent,
    setAccent,
    density,
    setDensity,
    enable3D,
    setEnable3D,
    reducedMotion,
    setReducedMotion,
  } = useNexus();

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Settings"
        title="Appearance"
        description="Customize your Samsung One UI theme, accent palette, layout density, and 3D emblem rendering. Non-secret preferences persist locally."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Settings", href: "/settings" },
          { label: "Appearance" },
        ]}
      />

      <article className="focus-block">
        <h2>Theme Mode</h2>
        <div className="segmented">
          {(["system", "light", "dark", "contrast"] as ThemeMode[]).map((m) => (
            <button key={m} aria-pressed={theme === m} onClick={() => setTheme(m)}>
              {m}
            </button>
          ))}
        </div>

        <h2>Accent Palette</h2>
        <div className="segmented">
          {(["cobalt", "violet", "emerald", "graphite"] as AccentPalette[]).map(
            (a) => (
              <button key={a} aria-pressed={accent === a} onClick={() => setAccent(a)}>
                {a}
              </button>
            ),
          )}
        </div>

        <h2>Layout Density</h2>
        <div className="row">
          {(["comfortable", "compact"] as DensityMode[]).map((d) => (
            <button
              key={d}
              type="button"
              className={`btn ${density === d ? "primary" : ""}`}
              onClick={() => setDensity(d)}
            >
              {d}
            </button>
          ))}
        </div>

        <label style={{ flexDirection: "row", alignItems: "center" }}>
          <input
            type="checkbox"
            checked={enable3D}
            onChange={(e) => setEnable3D(e.target.checked)}
          />
          Enable interactive 3D WebGL NEXUS emblem (with automatic static SVG fallback)
        </label>

        <label style={{ flexDirection: "row", alignItems: "center" }}>
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
          />
          Reduce motion across transitions and 3D emblem
        </label>
      </article>
    </div>
  );
}
