"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { base as envBase, demo } from "./env";

export type ThemeMode = "light" | "dark" | "system" | "contrast";
export type AccentPalette = "cobalt" | "violet" | "emerald" | "graphite";
export type DensityMode = "comfortable" | "compact";
export type ConnectionState =
  | "unconfigured"
  | "connecting"
  | "connected"
  | "disconnected";

export type HealthSnapshot = {
  liveness: "ok" | "error" | "unknown";
  readiness: "ok" | "degraded" | "unknown";
  latencyMs: number | null;
  lastChecked: string | null;
  error: string | null;
};

export type SystemMetrics = {
  version: string;
  environment?: string;
  uptime_seconds?: number;
  storage_mode: string;
  cache_mode: string;
  ai_provider: string;
  ai_configured?: boolean;
  counts: {
    bookmarks: number;
    notes: number;
    habits: number;
    expenses: number;
    catalog_items: number;
    prompt_templates: number;
    ai_runs: number;
    audit_logs: number;
  };
};

export type CatalogItem = {
  id: string;
  title: string;
  domain: string;
  status: string;
  rating?: number | null;
  notes?: string;
  is_public?: boolean;
  tags?: string[];
};

export type ApiResponse<T = unknown> = {
  ok: boolean;
  status: number;
  durationMs: number;
  headers: Record<string, string>;
  data: T | null;
  raw: unknown;
  error: string | null;
};

type NexusContextValue = {
  isDemo: boolean;
  apiBase: string;
  setApiBase: (url: string) => void;
  apiKey: string;
  setApiKey: (key: string) => void;
  clearCredentials: () => void;
  connectionState: ConnectionState;
  offline: boolean;
  health: HealthSnapshot;
  presence: string | null;
  presenceUpdatedAt: string | null;
  catalogCount: number | null;
  metrics: SystemMetrics | null;
  busy: boolean;
  refreshAll: () => Promise<void>;
  refreshMetrics: () => Promise<void>;
  updatePresence: (nextState: string) => Promise<void>;
  apiFetch: <T = unknown>(
    path: string,
    options?: {
      method?: string;
      body?: unknown;
      headers?: Record<string, string>;
      requireKey?: boolean;
      signal?: AbortSignal;
    },
  ) => Promise<ApiResponse<T>>;
  // UI Preferences (non-secret, persisted to localStorage)
  theme: ThemeMode;
  resolvedTheme: "light" | "dark" | "contrast";
  setTheme: (mode: ThemeMode) => void;
  accent: AccentPalette;
  setAccent: (accent: AccentPalette) => void;
  density: DensityMode;
  setDensity: (density: DensityMode) => void;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  enable3D: boolean;
  setEnable3D: (v: boolean) => void;
  quickControlOpen: boolean;
  setQuickControlOpen: (open: boolean) => void;
  jumpOpen: boolean;
  setJumpOpen: (open: boolean) => void;
};

const NexusContext = createContext<NexusContextValue | null>(null);

const PREFS_KEY = "nexus_one_ui_prefs_v1";

export function NexusProvider({ children }: { children: React.ReactNode }) {
  const [apiBase, setApiBaseState] = useState<string>(envBase);
  const [apiKey, setApiKeyState] = useState<string>("");
  const [offline, setOffline] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const refreshSeqRef = useRef(0);
  const refreshAbortRef = useRef<AbortController | null>(null);

  const [connectionState, setConnectionState] = useState<ConnectionState>(
    envBase ? "connecting" : "unconfigured",
  );
  const [health, setHealth] = useState<HealthSnapshot>({
    liveness: "unknown",
    readiness: "unknown",
    latencyMs: null,
    lastChecked: null,
    error: null,
  });
  const [presence, setPresence] = useState<string | null>(null);
  const [presenceUpdatedAt, setPresenceUpdatedAt] = useState<string | null>(
    null,
  );
  const [catalogCount, setCatalogCount] = useState<number | null>(null);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);

  const [theme, setThemeState] = useState<ThemeMode>("system");
  const [systemDark, setSystemDark] = useState<boolean>(false);
  const [accent, setAccentState] = useState<AccentPalette>("cobalt");
  const [density, setDensityState] = useState<DensityMode>("comfortable");
  const [reducedMotion, setReducedMotionState] = useState<boolean>(false);
  const [enable3D, setEnable3DState] = useState<boolean>(true);
  const [quickControlOpen, setQuickControlOpen] = useState<boolean>(false);
  const [jumpOpen, setJumpOpen] = useState<boolean>(false);

  // Load non-secret UI preferences on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(PREFS_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (["light", "dark", "system", "contrast"].includes(p.theme))
          setThemeState(p.theme);
        if (["cobalt", "violet", "emerald", "graphite"].includes(p.accent))
          setAccentState(p.accent);
        if (["comfortable", "compact"].includes(p.density))
          setDensityState(p.density);
        if (typeof p.reducedMotion === "boolean")
          setReducedMotionState(p.reducedMotion);
        if (typeof p.enable3D === "boolean") setEnable3DState(p.enable3D);
        if (typeof p.apiBase === "string" && p.apiBase && !envBase) {
          setApiBaseState(p.apiBase.replace(/\/$/, ""));
        }
      }
    } catch {
      // Ignore storage errors in private browsing modes
    }

    const mqDark = window.matchMedia("(prefers-color-scheme: dark)");
    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setSystemDark(mqDark.matches);
    if (mqMotion.matches) setReducedMotionState(true);

    const onDark = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    const onNet = () => setOffline(!navigator.onLine);
    onNet();

    mqDark.addEventListener("change", onDark);
    window.addEventListener("online", onNet);
    window.addEventListener("offline", onNet);
    return () => {
      mqDark.removeEventListener("change", onDark);
      window.removeEventListener("online", onNet);
      window.removeEventListener("offline", onNet);
    };
  }, []);

  const persistPrefs = useCallback(
    (patch: Record<string, unknown>) => {
      try {
        const cur = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
        localStorage.setItem(PREFS_KEY, JSON.stringify({ ...cur, ...patch }));
      } catch {
        // Ignore storage errors
      }
    },
    [],
  );

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      setThemeState(mode);
      persistPrefs({ theme: mode });
    },
    [persistPrefs],
  );
  const setAccent = useCallback(
    (a: AccentPalette) => {
      setAccentState(a);
      persistPrefs({ accent: a });
    },
    [persistPrefs],
  );
  const setDensity = useCallback(
    (d: DensityMode) => {
      setDensityState(d);
      persistPrefs({ density: d });
    },
    [persistPrefs],
  );
  const setReducedMotion = useCallback(
    (v: boolean) => {
      setReducedMotionState(v);
      persistPrefs({ reducedMotion: v });
    },
    [persistPrefs],
  );
  const setEnable3D = useCallback(
    (v: boolean) => {
      setEnable3DState(v);
      persistPrefs({ enable3D: v });
    },
    [persistPrefs],
  );
  const setApiBase = useCallback(
    (url: string) => {
      const cleaned = url.trim().replace(/\/$/, "");
      setApiBaseState(cleaned);
      persistPrefs({ apiBase: cleaned });
    },
    [persistPrefs],
  );
  const setApiKey = useCallback((key: string) => {
    setApiKeyState(key.trim());
  }, []);
  const clearCredentials = useCallback(() => {
    setApiKeyState("");
    setMetrics(null);
  }, []);

  const resolvedTheme: "light" | "dark" | "contrast" =
    theme === "system" ? (systemDark ? "dark" : "light") : theme;

  const apiFetch = useCallback(
    async <T = unknown,>(
      path: string,
      options?: {
        method?: string;
        body?: unknown;
        headers?: Record<string, string>;
        requireKey?: boolean;
        signal?: AbortSignal;
      },
    ): Promise<ApiResponse<T>> => {
      const method = options?.method ?? "GET";
      if (!apiBase) {
        return {
          ok: false,
          status: 0,
          durationMs: 0,
          headers: {},
          data: null,
          raw: null,
          error:
            "Backend API URL is not configured. Set NEXT_PUBLIC_API_URL or configure it in Settings → Connectivity.",
        };
      }
      if (!path.startsWith("/")) {
        return {
          ok: false,
          status: 0,
          durationMs: 0,
          headers: {},
          data: null,
          raw: null,
          error: "Only relative API paths starting with '/' are permitted.",
        };
      }
      const needsKey =
        options?.requireKey ||
        Boolean(
          apiKey &&
            (path.startsWith("/v1/auth") ||
              path.startsWith("/v1/hub") ||
              path.startsWith("/v1/ai") ||
              path.startsWith("/v1/prompts") ||
              path.startsWith("/v1/system") ||
              method !== "GET"),
        );

      const headers: Record<string, string> = {
        ...(options?.headers ?? {}),
      };
      if (needsKey && apiKey) {
        headers["X-API-Key"] = apiKey;
      }
      if (options?.body !== undefined && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }

      const started = performance.now();
      try {
        const res = await fetch(apiBase + path, {
          method,
          cache: "no-store",
          signal: options?.signal ?? AbortSignal.timeout(8000),
          headers,
          body:
            options?.body !== undefined
              ? JSON.stringify(options.body)
              : undefined,
        });
        const durationMs = Math.max(1, Math.round(performance.now() - started));
        const resHeaders: Record<string, string> = {};
        res.headers.forEach((v, k) => {
          resHeaders[k] = v;
        });
        let raw: unknown = null;
        const ct = res.headers.get("content-type") ?? "";
        if (ct.includes("json")) {
          raw = await res.json();
        } else {
          raw = await res.text();
        }
        if (!res.ok) {
          const detail =
            typeof raw === "object" && raw !== null && "detail" in raw
              ? String((raw as { detail: unknown }).detail)
              : `HTTP ${res.status}`;
          return {
            ok: false,
            status: res.status,
            durationMs,
            headers: resHeaders,
            data: null,
            raw,
            error: detail,
          };
        }
        const data =
          typeof raw === "object" && raw !== null && "data" in raw
            ? ((raw as { data: T }).data ?? null)
            : (raw as T);
        return {
          ok: true,
          status: res.status,
          durationMs,
          headers: resHeaders,
          data,
          raw,
          error: null,
        };
      } catch (err) {
        const durationMs = Math.max(1, Math.round(performance.now() - started));
        return {
          ok: false,
          status: 0,
          durationMs,
          headers: {},
          data: null,
          raw: null,
          error:
            err instanceof Error ? err.message : "Backend connection failed",
        };
      }
    },
    [apiBase, apiKey],
  );

  const refreshAll = useCallback(async () => {
    if (!apiBase) {
      setConnectionState("unconfigured");
      setHealth({
        liveness: "unknown",
        readiness: "unknown",
        latencyMs: null,
        lastChecked: null,
        error: "Backend API URL not configured.",
      });
      setPresence(null);
      setCatalogCount(null);
      setMetrics(null);
      return;
    }

    refreshAbortRef.current?.abort();
    const controller = new AbortController();
    refreshAbortRef.current = controller;
    const seq = ++refreshSeqRef.current;
    setBusy(true);
    setConnectionState((prev) => (prev === "connected" ? prev : "connecting"));
    try {
      const [hRes, rRes] = await Promise.all([
        apiFetch<{ status: string }>("/health", { signal: controller.signal }),
        apiFetch<{ status: string }>("/ready", { signal: controller.signal }),
      ]);
      if (seq !== refreshSeqRef.current) return;
      const checkedAt = new Date().toISOString();
      if (!hRes.ok) {
        setConnectionState("disconnected");
        setHealth({
          liveness: "error",
          readiness: "unknown",
          latencyMs: null,
          lastChecked: checkedAt,
          error: hRes.error || "Unable to reach backend /health endpoint.",
        });
        return;
      }
      setConnectionState("connected");
      setHealth({
        liveness: "ok",
        readiness: rRes.ok ? "ok" : "degraded",
        latencyMs: hRes.durationMs,
        lastChecked: checkedAt,
        error: rRes.ok ? null : rRes.error || "Dependency readiness degraded.",
      });

      const [pRes, cRes] = await Promise.all([
        apiFetch<{ state?: string; updated_at?: string }>("/v1/profile/status", {
          signal: controller.signal,
        }),
        apiFetch<{ total?: number }>("/v1/catalog/stats", {
          signal: controller.signal,
        }),
      ]);
      if (seq !== refreshSeqRef.current) return;
      if (pRes.ok && pRes.data) {
        setPresence(pRes.data.state ?? "offline");
        setPresenceUpdatedAt(pRes.data.updated_at ?? null);
      }
      if (cRes.ok && cRes.data && typeof cRes.data.total === "number") {
        setCatalogCount(cRes.data.total);
      }

      if (apiKey) {
        const mRes = await apiFetch<SystemMetrics>("/v1/system/metrics", {
          requireKey: true,
          signal: controller.signal,
        });
        if (seq !== refreshSeqRef.current) return;
        if (mRes.ok && mRes.data) {
          setMetrics(mRes.data);
        }
      } else {
        setMetrics(null);
      }
    } finally {
      if (seq === refreshSeqRef.current) {
        setBusy(false);
      }
    }
  }, [apiBase, apiFetch, apiKey]);

  const refreshMetrics = useCallback(async () => {
    if (!apiBase || !apiKey) {
      setMetrics(null);
      return;
    }
    const mRes = await apiFetch<SystemMetrics>("/v1/system/metrics", {
      requireKey: true,
    });
    if (mRes.ok && mRes.data) {
      setMetrics(mRes.data);
    }
  }, [apiBase, apiFetch, apiKey]);

  const updatePresence = useCallback(
    async (nextState: string) => {
      const res = await apiFetch<{ state?: string }>("/v1/profile/status", {
        method: "PUT",
        body: { state: nextState },
        requireKey: true,
      });
      if (!res.ok) {
        throw new Error(res.error || "Failed to update presence.");
      }
      setPresence(res.data?.state ?? nextState);
      setPresenceUpdatedAt(new Date().toISOString());
    },
    [apiFetch],
  );

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Global Cmd/Ctrl+K shortcut without any visible "K" badge in the header
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setJumpOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const value = useMemo<NexusContextValue>(
    () => ({
      isDemo: demo,
      apiBase,
      setApiBase,
      apiKey,
      setApiKey,
      clearCredentials,
      connectionState,
      offline,
      health,
      presence,
      presenceUpdatedAt,
      catalogCount,
      metrics,
      busy,
      refreshAll,
      refreshMetrics,
      updatePresence,
      apiFetch,
      theme,
      resolvedTheme,
      setTheme,
      accent,
      setAccent,
      density,
      setDensity,
      reducedMotion,
      setReducedMotion,
      enable3D,
      setEnable3D,
      quickControlOpen,
      setQuickControlOpen,
      jumpOpen,
      setJumpOpen,
    }),
    [
      apiBase,
      setApiBase,
      apiKey,
      setApiKey,
      clearCredentials,
      connectionState,
      offline,
      health,
      presence,
      presenceUpdatedAt,
      catalogCount,
      metrics,
      busy,
      refreshAll,
      refreshMetrics,
      updatePresence,
      apiFetch,
      theme,
      resolvedTheme,
      setTheme,
      accent,
      setAccent,
      density,
      setDensity,
      reducedMotion,
      setReducedMotion,
      enable3D,
      setEnable3D,
      quickControlOpen,
      jumpOpen,
    ],
  );

  return (
    <NexusContext.Provider value={value}>{children}</NexusContext.Provider>
  );
}

export function useNexus() {
  const ctx = useContext(NexusContext);
  if (!ctx) throw new Error("useNexus must be used within NexusProvider");
  return ctx;
}
