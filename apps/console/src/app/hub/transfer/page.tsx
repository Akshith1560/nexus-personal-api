"use client";

import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";
import { Transfer } from "../../transfer";

export default function TransferPage() {
  const { apiKey, refreshMetrics } = useNexus();
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Personal Hub"
        title="JSON & CSV Transfer"
        description="Export your private Personal Hub records or perform validated transactional JSON imports."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Personal Hub", href: "/hub" },
          { label: "Transfer" },
        ]}
      />
      <AuthGate scopeHint="hub:read, hub:write">
        <Transfer secret={apiKey} onImported={() => void refreshMetrics()} />
      </AuthGate>
    </div>
  );
}
