"use client";

import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";
import { Habits } from "../../habits";

export default function HabitsPage() {
  const { apiKey } = useNexus();
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Personal Hub"
        title="Habits"
        description="Track daily and weekly habits with real 90-day check-in heatmaps and streak statistics."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Personal Hub", href: "/hub" },
          { label: "Habits" },
        ]}
      />
      <AuthGate scopeHint="hub:read, hub:write">
        <Habits secret={apiKey} />
      </AuthGate>
    </div>
  );
}
