export type RouteGroupId =
  | "main"
  | "hub"
  | "ai"
  | "system"
  | "settings"
  | "docs";

export type RouteItem = {
  href: string;
  label: string;
  shortLabel?: string;
  group: RouteGroupId;
  description: string;
  requiresAuth?: boolean;
};

export const ROUTE_GROUPS: { id: RouteGroupId; label: string }[] = [
  { id: "main", label: "Platform" },
  { id: "hub", label: "Personal Hub" },
  { id: "ai", label: "AI & Automation" },
  { id: "system", label: "System & Security" },
  { id: "settings", label: "Settings" },
  { id: "docs", label: "Documentation" },
];

export const ROUTES: RouteItem[] = [
  // Main Platform
  { href: "/", label: "Overview", group: "main", description: "Live operating dashboard, health, presence, and quick controls" },
  { href: "/playground", label: "API Playground", shortLabel: "Playground", group: "main", description: "Interactive OpenAPI request runner against your live backend" },
  { href: "/api-keys", label: "API Keys", group: "main", description: "Create, inspect, and revoke least-privilege API keys", requiresAuth: true },
  { href: "/catalog", label: "Catalog", group: "main", description: "Media and personal catalog with visibility and status controls" },
  { href: "/hub", label: "Personal Hub", shortLabel: "Hub", group: "main", description: "Private bookmarks, notes, habits, expenses, and transfer", requiresAuth: true },
  { href: "/ai", label: "AI Studio", shortLabel: "AI", group: "main", description: "Provider discovery, completions, SSE streaming, and prompt vault", requiresAuth: true },
  { href: "/settings", label: "Settings", group: "main", description: "Connectivity, profile, appearance, privacy, and accessibility" },

  // Personal Hub
  { href: "/hub/bookmarks", label: "Bookmarks", group: "hub", description: "Saved links, favorites, read state, and optional metadata enrichment", requiresAuth: true },
  { href: "/hub/notes", label: "Notes", group: "hub", description: "Versioned Markdown notes with full revision history", requiresAuth: true },
  { href: "/hub/habits", label: "Habits", group: "hub", description: "Daily and weekly habits with 90-day check-in heatmaps", requiresAuth: true },
  { href: "/hub/expenses", label: "Expenses", group: "hub", description: "Integer minor-unit multi-currency expense tracking", requiresAuth: true },
  { href: "/hub/transfer", label: "Transfer", group: "hub", description: "Portable JSON and CSV export and transactional import", requiresAuth: true },
  { href: "/hub/trash", label: "Trash & Restore", shortLabel: "Trash", group: "hub", description: "Recover soft-deleted Personal Hub bookmarks", requiresAuth: true },

  // AI & Automation
  { href: "/ai/playground", label: "AI Playground", group: "ai", description: "Live completion, SSE token streaming, and cancellation", requiresAuth: true },
  { href: "/ai/models", label: "Providers & Models", shortLabel: "Models", group: "ai", description: "Honest provider configuration and supported model inventory", requiresAuth: true },
  { href: "/ai/prompts", label: "Prompt Vault", shortLabel: "Prompts", group: "ai", description: "Immutable versioned prompt templates with variable checks", requiresAuth: true },
  { href: "/ai/history", label: "Run History", shortLabel: "History", group: "ai", description: "Redacted AI execution log without stored prompt content", requiresAuth: true },
  { href: "/ai/usage", label: "Usage & Tokens", shortLabel: "Usage", group: "ai", description: "Measured token counts and request latency summaries", requiresAuth: true },
  { href: "/ai/webhooks", label: "Webhooks", group: "ai", description: "Outbound webhook engine readiness and signing configuration", requiresAuth: true },
  { href: "/ai/agents", label: "Agents & MCP", shortLabel: "Agents", group: "ai", description: "Scoped agent capabilities and MCP interoperability status", requiresAuth: true },
  { href: "/ai/integrations", label: "Integrations", group: "ai", description: "Authorized connector framework and sync readiness", requiresAuth: true },

  // System & Security
  { href: "/system", label: "System Center", shortLabel: "System", group: "system", description: "Live runtime diagnostics, dependencies, and storage telemetry" },
  { href: "/system/health", label: "Health & Readiness", shortLabel: "Health", group: "system", description: "Separate /health liveness and /ready dependency probes" },
  { href: "/system/metrics", label: "System Metrics", shortLabel: "Metrics", group: "system", description: "Real database record counts, uptime, and runtime modes", requiresAuth: true },
  { href: "/system/activity", label: "Activity Feed", shortLabel: "Activity", group: "system", description: "Live chronological activity from system audit logs", requiresAuth: true },
  { href: "/system/backups", label: "Backups", group: "system", description: "Backup readiness, persistence verification, and data exports", requiresAuth: true },
  { href: "/system/recovery", label: "Recovery", group: "system", description: "Verified SQLite and PostgreSQL recovery procedures", requiresAuth: true },
  { href: "/security", label: "Security", group: "system", description: "Authentication posture, credential boundaries, and headers" },
  { href: "/security/sessions", label: "Sessions & Tokens", shortLabel: "Sessions", group: "system", description: "Active API keys and JWT refresh token revocation", requiresAuth: true },
  { href: "/security/audit", label: "Audit Log", group: "system", description: "Filterable, redacted security audit trail", requiresAuth: true },

  // Settings
  { href: "/settings/profile", label: "Profile & Presence", shortLabel: "Profile", group: "settings", description: "Public profile fields and live presence status", requiresAuth: true },
  { href: "/settings/appearance", label: "Appearance", group: "settings", description: "Theme, accent palette, layout density, and 3D emblem" },
  { href: "/settings/connectivity", label: "Connectivity", group: "settings", description: "Live API backend URL and in-memory API key session" },
  { href: "/settings/privacy", label: "Privacy", group: "settings", description: "Data isolation, public visibility, and credential clearing" },
  { href: "/settings/accessibility", label: "Accessibility", group: "settings", description: "High contrast, reduced motion, and keyboard navigation" },
  { href: "/settings/about", label: "About NEXUS", shortLabel: "About", group: "settings", description: "Version, architecture, and zero-cost engineering invariants" },

  // Documentation
  { href: "/docs", label: "Documentation", group: "docs", description: "Guides, live OpenAPI reference, and architecture docs" },
  { href: "/docs/api", label: "API Reference", group: "docs", description: "Live OpenAPI 3.1 endpoints discovered from your backend" },
  { href: "/docs/getting-started", label: "Getting Started", group: "docs", description: "Zero-cost local and cloud setup instructions" },
  { href: "/docs/architecture", label: "Architecture", group: "docs", description: "Modular monolith boundaries, security, and storage parity" },
];

export const PRIMARY_NAV = ROUTES.filter((r) => r.group === "main");
