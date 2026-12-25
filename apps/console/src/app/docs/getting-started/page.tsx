"use client";

import Link from "next/link";
import { PageHeader } from "../../../components/StateViews";

export default function DocsGettingStartedPage() {
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Documentation"
        title="Getting Started"
        description="Run NEXUS live locally or connect to a zero-cost Render + Neon + Vercel deployment."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Docs", href: "/docs" },
          { label: "Getting Started" },
        ]}
      />
      <article className="focus-block">
        <h2>1. Start the FastAPI Core Backend</h2>
        <pre>{`cd apps/core
uv run uvicorn nexus_core.main:app --reload --port 8000`}</pre>
        <h2>2. Start the Live Next.js Console</h2>
        <pre>{`# Set NEXT_PUBLIC_API_URL to your FastAPI backend origin
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 pnpm --filter @nexus/console dev`}</pre>
        <h2>3. Connect &amp; Issue Scoped Keys</h2>
        <p className="muted-copy">
          Open Connectivity settings to confirm /health and /ready, then enter your master API key
          in tab memory to issue least-privilege keys for Hub, AI, and System workflows.
        </p>
        <div className="row">
          <Link className="btn primary" href="/settings/connectivity">
            Open Connectivity
          </Link>
          <Link className="btn" href="/api-keys">
            API Key Management
          </Link>
        </div>
      </article>
    </div>
  );
}
