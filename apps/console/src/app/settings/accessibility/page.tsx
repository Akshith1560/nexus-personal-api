"use client";

import { useNexus } from "../../../lib/nexus-context";
import { PageHeader } from "../../../components/StateViews";

export default function SettingsAccessibilityPage() {
  const { theme, setTheme, reducedMotion, setReducedMotion, enable3D, setEnable3D } =
    useNexus();

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Settings"
        title="Accessibility"
        description="WCAG 2.2 AA oriented controls for contrast, reduced motion, and keyboard navigation."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Settings", href: "/settings" },
          { label: "Accessibility" },
        ]}
      />
      <article className="focus-block">
        <label style={{ flexDirection: "row", alignItems: "center" }}>
          <input
            type="checkbox"
            checked={theme === "contrast"}
            onChange={(e) => setTheme(e.target.checked ? "contrast" : "system")}
          />
          Enable High Contrast Theme (black canvas, crisp white borders, yellow focus rings)
        </label>
        <label style={{ flexDirection: "row", alignItems: "center" }}>
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
          />
          Prefer Reduced Motion (disables animations and switches 3D emblem to static mode)
        </label>
        <label style={{ flexDirection: "row", alignItems: "center" }}>
          <input
            type="checkbox"
            checked={!enable3D}
            onChange={(e) => setEnable3D(!e.target.checked)}
          />
          Use Crisp Static SVG Emblem instead of WebGL
        </label>
        <h2>Keyboard Shortcuts</h2>
        <div className="grouped-list">
          <div className="grouped-row">
            <strong>Jump to Destination</strong>
            <span className="row-desc">Ctrl + K / Cmd + K</span>
          </div>
          <div className="grouped-row">
            <strong>Skip to Main Content</strong>
            <span className="row-desc">Tab from top of page</span>
          </div>
        </div>
      </article>
    </div>
  );
}
