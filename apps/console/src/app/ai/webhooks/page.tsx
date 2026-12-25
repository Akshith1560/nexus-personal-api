"use client";

import { useEffect, useState } from "react";
import { Webhook } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader, StatusPill } from "../../../components/StateViews";

export default function AiWebhooksPage() {
  const { apiFetch, connectionState } = useNexus();
  const [webhookRoutes, setWebhookRoutes] = useState<string[]>([]);

  useEffect(() => {
    if (connectionState !== "connected") return;
    void apiFetch<{ paths?: Record<string, unknown> }>("/openapi.json").then((res) => {
      if (res.ok && res.data?.paths) {
        setWebhookRoutes(
          Object.keys(res.data.paths).filter((p) => p.includes("webhook")),
        );
      }
    });
  }, [connectionState, apiFetch]);

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="AI & Automation"
        title="Webhooks"
        description="Outbound event delivery status inspected against your live OpenAPI contract."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "AI Studio", href: "/ai" },
          { label: "Webhooks" },
        ]}
      />
      <AuthGate scopeHint="system:read">
        <article className="focus-block">
          <div className="card-head">
            <h2>
              <Webhook aria-hidden /> Transactional Outbox &amp; HMAC Delivery
            </h2>
            <StatusPill
              tone={webhookRoutes.length > 0 ? "ok" : "warn"}
              label={
                webhookRoutes.length > 0
                  ? `${webhookRoutes.length} routes active`
                  : "Backend module pending (Priority 3)"
              }
            />
          </div>
          <p className="muted-copy">
            {webhookRoutes.length > 0
              ? `Discovered routes: ${webhookRoutes.join(", ")}`
              : "The connected backend OpenAPI contract does not expose /v1/webhooks yet. Outbound delivery requires encrypted signing secrets (not hash-only), SSRF-checked destinations, and a transactional outbox worker before activation."}
          </p>
        </article>
      </AuthGate>
    </div>
  );
}
