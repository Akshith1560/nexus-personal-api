"use client";
import { useState } from "react";
import { Activity, Cpu, Play, Sparkles, ShieldCheck } from "lucide-react";
import { base, demo } from "../lib/env";

type Props = { secret: string };
type PromptItem = {
  slug: string;
  version: number;
  template: string;
  updated_at: string;
};

const demoPrompts: PromptItem[] = [
  {
    slug: "daily-brief",
    version: 2,
    template: "Summarize active habits, top bookmarks, and focus priorities.",
    updated_at: "2026-12-24T00:00:00Z",
  },
  {
    slug: "release-notes",
    version: 1,
    template: "Draft concise changelog bullets from recent commits.",
    updated_at: "2026-12-23T12:00:00Z",
  },
];

const demoMetrics = {
  version: "1.0.0",
  storage_mode: "memory",
  cache_mode: "memory",
  ai_provider: "mock",
  counts: {
    bookmarks: 12,
    notes: 8,
    habits: 4,
    expenses: 19,
    catalog_items: 3,
    prompt_templates: 2,
    ai_runs: 14,
    audit_logs: 42,
  },
};

export function AiStudio({ secret }: Props) {
  const [prompt, setPrompt] = useState("Summarize my Nexus API readiness.");
  const [slug, setSlug] = useState("daily-brief");
  const [reply, setReply] = useState("");
  const [prompts, setPrompts] = useState<PromptItem[]>(demo ? demoPrompts : []);
  const [metrics, setMetrics] = useState<typeof demoMetrics | null>(
    demo ? demoMetrics : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function callApi(url: string, method = "GET", body?: object) {
    const res = await fetch(base + url, {
      method,
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
      headers: {
        ...(secret ? { "X-API-Key": secret } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    if (!res.ok) throw Error(json.detail || "Request failed");
    return json.data;
  }

  async function runCompletion() {
    setError("");
    setBusy(true);
    try {
      if (demo) {
        setReply(
          JSON.stringify(
            {
              provider: "mock",
              prompt_slug: slug,
              output: `[mock:${slug}] ${prompt.trim() || "Ready."}`,
              usage: { prompt_tokens: 18, completion_tokens: 24 },
            },
            null,
            2,
          ),
        );
        return;
      }
      const data = await callApi("/v1/ai/complete", "POST", {
        prompt,
        prompt_slug: slug || undefined,
      });
      setReply(JSON.stringify(data, null, 2));
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI request failed");
    } finally {
      setBusy(false);
    }
  }

  async function loadSystem() {
    setError("");
    setBusy(true);
    try {
      if (demo) {
        setPrompts(demoPrompts);
        setMetrics(demoMetrics);
        return;
      }
      const [m, p] = await Promise.all([
        callApi("/v1/system/metrics"),
        callApi("/v1/prompts"),
      ]);
      setMetrics(m);
      setPrompts(p.items || p || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load system data");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ai-grid">
      {error && (
        <p role="alert" className="banner-alert">
          {error}
        </p>
      )}
      <article className="ai-card">
        <h2>
          <Sparkles /> Nexus AI Completion
        </h2>
        <p>
          Run scoped completions through the credential-free mock provider or
          your configured live backend.
        </p>
        <div className="editor-stack">
          <label>
            Prompt template
            <select
              aria-label="Prompt template"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            >
              {(prompts.length ? prompts : demoPrompts).map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.slug} (v{p.version})
                </option>
              ))}
            </select>
          </label>
          <label>
            Prompt input
            <textarea
              aria-label="Prompt input"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </label>
          <div className="row">
            <button
              className="primary"
              disabled={busy}
              onClick={() => void runCompletion()}
            >
              <Play /> Run completion
            </button>
            <button disabled={busy} onClick={() => void loadSystem()}>
              <Activity /> Sync telemetry
            </button>
          </div>
        </div>
        <pre aria-live="polite">
          {reply || "Run a completion to inspect the structured AI response."}
        </pre>
      </article>

      <div className="gridbox">
        <article>
          <h2>
            <Cpu /> Provider runtime
          </h2>
          <strong>{metrics ? metrics.ai_provider : "mock"}</strong>
          <p>
            Storage: {metrics ? metrics.storage_mode : "memory"} · Cache:{" "}
            {metrics ? metrics.cache_mode : "memory"}
          </p>
        </article>
        <article>
          <h2>
            <Sparkles /> Versioned prompts
          </h2>
          <strong>{prompts.length}</strong>
          <p>Immutable prompt templates under /v1/prompts</p>
        </article>
        <article>
          <h2>
            <ShieldCheck /> Audited runs
          </h2>
          <strong>{metrics ? metrics.counts.ai_runs : 0}</strong>
          <p>
            {metrics ? metrics.counts.audit_logs : 0} total audit log events
          </p>
        </article>
      </div>
    </div>
  );
}
