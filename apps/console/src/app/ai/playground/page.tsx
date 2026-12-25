"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Radio, Square } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader, StatusPill } from "../../../components/StateViews";

type PromptTpl = { slug: string; version: number; default_model: string };

export default function AiPlaygroundPage() {
  const { apiFetch, apiBase, apiKey, refreshAll } = useNexus();
  const [mode, setMode] = useState<"prompt" | "template">("prompt");
  const [prompt, setPrompt] = useState("Summarize my NEXUS API operational status.");
  const [templates, setTemplates] = useState<PromptTpl[]>([]);
  const [templateSlug, setTemplateSlug] = useState("");
  const [variablesJson, setVariablesJson] = useState("{}");
  const [output, setOutput] = useState("");
  const [isMockResult, setIsMockResult] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!apiKey) return;
    void apiFetch<PromptTpl[]>("/v1/prompts", { requireKey: true }).then((res) => {
      if (res.ok && Array.isArray(res.data)) {
        setTemplates(res.data);
        if (res.data[0]) setTemplateSlug(res.data[0].slug);
      }
    });
  }, [apiKey, apiFetch]);

  function buildPayload(): Record<string, unknown> | null {
    if (mode === "prompt") {
      if (!prompt.trim()) {
        setError("Enter a prompt.");
        return null;
      }
      return { prompt: prompt.trim() };
    }
    if (!templateSlug) {
      setError("Select a prompt template first.");
      return null;
    }
    try {
      const vars = JSON.parse(variablesJson || "{}");
      return { template_slug: templateSlug, variables: vars };
    } catch {
      setError("Template variables must be valid JSON.");
      return null;
    }
  }

  async function runComplete() {
    setError("");
    const payload = buildPayload();
    if (!payload) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ is_mock?: boolean; provider?: string }>(
        "/v1/ai/complete",
        { method: "POST", requireKey: true, body: payload },
      );
      if (!res.ok) {
        setError(res.error || "Completion failed.");
        return;
      }
      setIsMockResult(Boolean(res.data?.is_mock || res.data?.provider === "mock"));
      setOutput(JSON.stringify(res.data, null, 2));
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function runStream() {
    setError("");
    const payload = buildPayload();
    if (!payload || !apiBase) return;
    setStreaming(true);
    setOutput("");
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch(`${apiBase}/v1/ai/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
        },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const text = await res.text();
        setError(text || `Stream failed (HTTP ${res.status})`);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let assembled = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";
        for (const ev of events) {
          const dataLine = ev
            .split("\n")
            .find((l) => l.startsWith("data:"));
          if (!dataLine) continue;
          try {
            const parsed = JSON.parse(dataLine.slice(5).trim());
            if (parsed.token) {
              assembled += parsed.token;
              setOutput(assembled);
            }
            if (parsed.provider) {
              setIsMockResult(Boolean(parsed.is_mock || parsed.provider === "mock"));
            }
          } catch {
            // Ignore partial JSON frames
          }
        }
      }
      await refreshAll();
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setOutput((prev) => prev + "\n\n[Stream cancelled by user]");
      } else {
        setError(err instanceof Error ? err.message : "Streaming error.");
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="AI Studio"
        title="AI Playground"
        description="Execute scoped completions or Server-Sent Events (SSE) streams with immediate client-side cancellation."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "AI Studio", href: "/ai" },
          { label: "Playground" },
        ]}
      />

      <AuthGate scopeHint="ai:exec">
        <article className="focus-block">
          <div className="row">
            <button
              type="button"
              className={`btn ${mode === "prompt" ? "primary" : ""}`}
              onClick={() => setMode("prompt")}
            >
              Raw Prompt
            </button>
            <button
              type="button"
              className={`btn ${mode === "template" ? "primary" : ""}`}
              onClick={() => setMode("template")}
            >
              Prompt Template ({templates.length})
            </button>
            {isMockResult !== null && (
              <StatusPill
                tone={isMockResult ? "warn" : "ok"}
                label={
                  isMockResult
                    ? "Deterministic Test Provider Output (Not Real LLM)"
                    : "Live Provider Output"
                }
              />
            )}
          </div>

          {mode === "prompt" ? (
            <label>
              Prompt Input
              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
            </label>
          ) : (
            <div className="form-stack">
              <label>
                Template Slug
                <select
                  value={templateSlug}
                  onChange={(e) => setTemplateSlug(e.target.value)}
                >
                  {templates.length === 0 ? (
                    <option value="">No templates in vault yet</option>
                  ) : (
                    templates.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {t.slug} (v{t.version} · {t.default_model})
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label>
                Template Variables (JSON)
                <textarea
                  rows={3}
                  value={variablesJson}
                  onChange={(e) => setVariablesJson(e.target.value)}
                />
              </label>
            </div>
          )}

          <div className="row">
            <button
              type="button"
              className="btn primary"
              disabled={busy || streaming}
              onClick={() => void runComplete()}
            >
              <Play aria-hidden /> Complete
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy || streaming}
              onClick={() => void runStream()}
            >
              <Radio aria-hidden /> Stream (SSE)
            </button>
            {streaming && (
              <button
                type="button"
                className="btn"
                onClick={() => abortRef.current?.abort()}
              >
                <Square aria-hidden /> Cancel Stream
              </button>
            )}
          </div>

          {error && <p role="alert" className="inline-error">{error}</p>}

          <pre aria-live="polite">
            {output || "Run a completion or SSE stream to inspect the live backend response."}
          </pre>
        </article>
      </AuthGate>
    </div>
  );
}
