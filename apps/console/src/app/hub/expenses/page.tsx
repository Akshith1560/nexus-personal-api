"use client";

import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";
import { Expenses } from "../../expenses";

export default function ExpensesPage() {
  const { apiKey } = useNexus();
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Personal Hub"
        title="Expenses"
        description="Integer minor-unit multi-currency expense tracking with monthly breakdowns and category summaries."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Personal Hub", href: "/hub" },
          { label: "Expenses" },
        ]}
      />
      <AuthGate scopeHint="hub:read, hub:write">
        <Expenses secret={apiKey} />
      </AuthGate>
    </div>
  );
}
