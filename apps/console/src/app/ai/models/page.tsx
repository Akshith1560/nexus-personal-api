"use client";

import { useEffect, useState } from "react";
import { Cpu, RefreshCw } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader, StatusPill } from "../../../components/StateViews";

type ProviderEntry = {
  id: string;
  name: string;
  kind: string;
  status: string;
  capabilities: string[];
  models: string[];
  note: string;
};

type ProviderResponse = {
  active_provider: string;
  live_configured: boolean;
  is_mock: boolean;
  default_model: string;
  providers: ProviderEntry[];
};

export default function AiModelsPage() {
  const { apiFetch, apiKey } = useNexus();
  const [info, setInfo] = useState<ProviderResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<ProviderResponse>("/v1/ai/providers", {
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Unable to fetch AI provider inventory.");
        return;
      }
      setInfo(res.data);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (apiKey) void load();
  }, [apiKey]);

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="AI Studio"
        title="Providers & Models"
        description="Honest provider discovery from /v1/ai/providers. External providers stay disabled until explicitly configured within budget."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "AI Studio", href: "/ai" },
          { label: "Providers & Models" },
        ]}
        actions={
          <button type="button" className="btn" disabled={busy || !apiKey} onClick={() => void load()}>
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      <AuthGate scopeHint="ai:exec">
        {error && <p role="alert" className="inline-error">{error}</p>}
        {info && (
          <>
            <article className="focus-block">
              <div className="card-head">
                <h2>
                  <Cpu aria-hidden /> Active Runtime: {info.active_provider}
                </h2>
                <StatusPill
                  tone={info.live_configured ? "ok" : "warn"}
                  label={
                    info.live_configured
                      ? "Live Provider Configured"
                      : info.is_mock
                        ? "Test Provider Active (Not Real LLM)"
                        : "AI Provider Not Configured"
                  }
                />
              </div>
              <p className="muted-copy">
                Default model: <code>{info.default_model}</code>
              </p>
            </article>

            <div className="three-col-grid">
              {info.providers.map((p) => (
                <article className="focus-block" key={p.id}>
                  <div className="card-head">
                    <h2>{p.name}</h2>
                    <StatusPill
                      tone={
                        p.status === "configured"
                          ? "ok"
                          : p.status === "active_mock"
                            ? "warn"
                            : "neutral"
                      }
                      label={p.status}
                    />
                  </div>
                  <p className="muted-copy">{p.note}</p>
                  <div className="mini-stats">
                    {p.capabilities.map((c) => (
                      <span key={c}>{c}</span>
                    ))}
                  </div>
                  <p className="muted-copy">
                    Models: {p.models.length ? p.models.join(", ") : "None configured"}
                  </p>
                </article>
              ))}
            </div>
          </>
        )}
      </AuthGate>
    </div>
  );
}
