"use client";

import Link from "next/link";
import {
  Activity,
  Bot,
  ChevronRight,
  Cpu,
  FileCode2,
  History,
  Plug,
  Sparkles,
  Webhook,
} from "lucide-react";
import { useNexus } from "../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../components/StateViews";

export default function AiStudioPage() {
  const { metrics } = useNexus();

  const sections = [
    { href: "/ai/playground", title: "AI Playground", icon: Sparkles, desc: "Run completions and SSE token streams with real cancellation." },
    { href: "/ai/models", title: "Providers & Models", icon: Cpu, desc: "Inspect active provider status (mock, local Ollama, or external)." },
    { href: "/ai/prompts", title: "Prompt Vault", icon: FileCode2, desc: "Create and manage versioned prompt templates under /v1/prompts." },
    { href: "/ai/history", title: "Run History", icon: History, desc: "Review redacted AI execution logs without stored prompt text." },
    { href: "/ai/usage", title: "Usage & Tokens", icon: Activity, desc: "Measured input/output token totals and latency averages." },
    { href: "/ai/webhooks", title: "Webhooks", icon: Webhook, desc: "Outbound event delivery readiness and HMAC signing architecture." },
    { href: "/ai/agents", title: "Agents & MCP", icon: Bot, desc: "Scoped tool permissions and Model Context Protocol boundaries." },
    { href: "/ai/integrations", title: "Integrations", icon: Plug, desc: "Authorized external connector status and privacy controls." },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Phase 7 Intelligence"
        title="AI Studio"
        description="Scoped AI completions, SSE streaming, immutable prompt versions, and redacted usage accounting. Mock output is always explicitly labeled and never presented as live LLM inference."
        breadcrumbs={[{ label: "Overview", href: "/" }, { label: "AI Studio" }]}
      />

      <AuthGate scopeHint="ai:exec, system:read">
        {metrics && (
          <div className="three-col-grid">
            <article className="focus-block">
              <small className="eyebrow">Active Provider</small>
              <strong className="metric-val">{metrics.ai_provider}</strong>
              <p className="muted-copy">
                {metrics.ai_configured
                  ? "Live external/local model configured"
                  : metrics.ai_provider === "mock"
                    ? "Deterministic test provider (not live inference)"
                    : "AI provider not configured"}
              </p>
            </article>
            <article className="focus-block">
              <small className="eyebrow">Prompt Vault</small>
              <strong className="metric-val">{metrics.counts.prompt_templates}</strong>
              <p className="muted-copy">Versioned templates in database</p>
            </article>
            <article className="focus-block">
              <small className="eyebrow">Audited Runs</small>
              <strong className="metric-val">{metrics.counts.ai_runs}</strong>
              <p className="muted-copy">Redacted executions recorded</p>
            </article>
          </div>
        )}

        <div className="three-col-grid">
          {sections.map((s) => {
            const Icon = s.icon;
            return (
              <article className="focus-block" key={s.href}>
                <div className="card-head">
                  <h2>
                    <Icon aria-hidden /> {s.title}
                  </h2>
                </div>
                <p className="muted-copy">{s.desc}</p>
                <Link className="card-link" href={s.href}>
                  Open {s.title} <ChevronRight aria-hidden />
                </Link>
              </article>
            );
          })}
        </div>
      </AuthGate>
    </div>
  );
}
