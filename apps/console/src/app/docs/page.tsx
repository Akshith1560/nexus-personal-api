"use client";

import Link from "next/link";
import { BookOpen, ChevronRight, Code2, Layers, Rocket } from "lucide-react";
import { PageHeader } from "../../components/StateViews";

const DOC_CARDS = [
  { href: "/docs/api", title: "Live API Reference", icon: Code2, desc: "Interactive endpoint explorer loaded directly from your backend /openapi.json." },
  { href: "/docs/getting-started", title: "Getting Started", icon: Rocket, desc: "Run NEXUS locally or deploy on zero-cost cloud infrastructure." },
  { href: "/docs/architecture", title: "Architecture", icon: Layers, desc: "Modular monolith boundaries, security invariants, and storage parity." },
];

export default function DocsOverviewPage() {
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Documentation"
        title="NEXUS Docs"
        description="Live API discovery, setup guides, and architectural invariants."
        breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Docs" }]}
      />
      <div className="three-col-grid">
        {DOC_CARDS.map((c) => {
          const Icon = c.icon;
          return (
            <article className="focus-block" key={c.href}>
              <div className="card-head">
                <h2>
                  <Icon aria-hidden /> {c.title}
                </h2>
              </div>
              <p className="muted-copy">{c.desc}</p>
              <Link className="card-link" href={c.href}>
                Read {c.title} <ChevronRight aria-hidden />
              </Link>
            </article>
          );
        })}
      </div>
      <article className="focus-block">
        <h2>
          <BookOpen aria-hidden /> Live Contract Principle
        </h2>
        <p className="muted-copy">
          All API documentation in NEXUS is synchronized directly with the runtime FastAPI OpenAPI
          3.1 schema and verified by automated contract tests.
        </p>
      </article>
    </div>
  );
}
