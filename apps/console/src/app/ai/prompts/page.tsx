"use client";

import { useEffect, useState } from "react";
import { FileCode2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";

type PromptRecord = {
  slug: string;
  version: number;
  system_prompt: string;
  user_template: string;
  variables: string[];
  default_model: string;
};

export default function PromptsPage() {
  const { apiFetch, apiKey, refreshAll } = useNexus();
  const [prompts, setPrompts] = useState<PromptRecord[]>([]);
  const [slug, setSlug] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("You are a concise personal assistant.");
  const [userTemplate, setUserTemplate] = useState("Summarize: {{topic}}");
  const [variables, setVariables] = useState("topic");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<PromptRecord[]>("/v1/prompts", { requireKey: true });
      if (!res.ok) {
        setError(res.error || "Failed to load prompts.");
        return;
      }
      setPrompts(Array.isArray(res.data) ? res.data : []);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (apiKey) void load();
  }, [apiKey]);

  async function createPrompt(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch("/v1/prompts", {
        method: "POST",
        requireKey: true,
        body: {
          slug: slug.trim(),
          system_prompt: systemPrompt,
          user_template: userTemplate,
          variables: variables.split(",").map((v) => v.trim()).filter(Boolean),
          default_model: "nexus-mock-1",
        },
      });
      if (!res.ok) {
        setError(res.error || "Failed to create prompt template.");
        return;
      }
      setSlug("");
      await Promise.all([load(), refreshAll()]);
    } finally {
      setBusy(false);
    }
  }

  async function deletePrompt(targetSlug: string) {
    if (!confirm(`Delete prompt template "${targetSlug}"?`)) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/v1/prompts/${targetSlug}`, {
        method: "DELETE",
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Delete failed.");
        return;
      }
      await Promise.all([load(), refreshAll()]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="AI Studio"
        title="Prompt Vault"
        description="Manage immutable versioned prompt templates with strict variable validation under /v1/prompts."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "AI Studio", href: "/ai" },
          { label: "Prompt Vault" },
        ]}
        actions={
          <button type="button" className="btn" disabled={busy || !apiKey} onClick={() => void load()}>
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      <AuthGate scopeHint="ai:exec">
        <article className="focus-block">
          <h2>
            <Plus aria-hidden /> Create Prompt Template
          </h2>
          <form className="form-stack" onSubmit={(e) => void createPrompt(e)}>
            <div className="two-col-grid">
              <label>
                Slug (lowercase letters, digits, hyphens)
                <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="daily-brief" required />
              </label>
              <label>
                Variables (comma separated)
                <input value={variables} onChange={(e) => setVariables(e.target.value)} placeholder="topic, audience" />
              </label>
            </div>
            <label>
              System Prompt
              <textarea rows={2} value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} />
            </label>
            <label>
              User Template
              <textarea rows={3} value={userTemplate} onChange={(e) => setUserTemplate(e.target.value)} required />
            </label>
            <div className="row">
              <button className="btn primary" type="submit" disabled={busy}>
                Save Template
              </button>
            </div>
          </form>
        </article>

        <article className="focus-block">
          <h2>
            <FileCode2 aria-hidden /> Stored Templates ({prompts.length})
          </h2>
          {error && <p role="alert" className="inline-error">{error}</p>}
          {prompts.length === 0 ? (
            <p className="muted-copy">No prompt templates created yet.</p>
          ) : (
            <div className="grouped-list">
              {prompts.map((p) => (
                <div className="grouped-row" key={p.slug}>
                  <div>
                    <strong>{p.slug}</strong> <code>v{p.version}</code>
                    <div className="muted-copy">{p.user_template}</div>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    style={{ marginLeft: "auto" }}
                    onClick={() => void deletePrompt(p.slug)}
                  >
                    <Trash2 aria-hidden /> Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </article>
      </AuthGate>
    </div>
  );
}
