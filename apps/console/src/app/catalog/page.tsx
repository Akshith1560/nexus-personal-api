"use client";

import { useEffect, useState } from "react";
import { Layers, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useNexus, type CatalogItem } from "../../lib/nexus-context";
import { PageHeader, StatusPill } from "../../components/StateViews";

const DOMAINS = ["books", "movies", "games", "music", "tv", "anime", "courses"];
const STATUSES = ["planned", "active", "completed", "paused", "dropped"];

export default function CatalogPage() {
  const { apiFetch, apiKey, connectionState, refreshAll } = useNexus();
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [domainFilter, setDomainFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [domain, setDomain] = useState("books");
  const [status, setStatus] = useState("planned");
  const [isPublic, setIsPublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function loadCatalog() {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<CatalogItem[]>("/v1/catalog?limit=100");
      if (!res.ok) {
        setError(res.error || "Unable to load catalog items.");
        return;
      }
      setItems(Array.isArray(res.data) ? res.data : []);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (connectionState === "connected") void loadCatalog();
  }, [connectionState]);

  async function createItem(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch("/v1/catalog", {
        method: "POST",
        requireKey: true,
        body: {
          title: title.trim(),
          domain,
          status,
          is_public: isPublic,
        },
      });
      if (!res.ok) {
        setError(res.error || "Failed to add catalog item.");
        return;
      }
      setTitle("");
      await Promise.all([loadCatalog(), refreshAll()]);
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(id: string) {
    if (!confirm("Delete this catalog item?")) return;
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch(`/v1/catalog/${id}`, {
        method: "DELETE",
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Failed to delete catalog item.");
        return;
      }
      await Promise.all([loadCatalog(), refreshAll()]);
    } finally {
      setBusy(false);
    }
  }

  const visible = items.filter((it) => {
    if (domainFilter !== "all" && it.domain !== domainFilter) return false;
    return `${it.title} ${it.domain} ${it.status}`
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  });

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Personal Collection"
        title="Media & Personal Catalog"
        description="Live catalog entries synchronized directly with your backend database. Public and private visibility are enforced server-side."
        breadcrumbs={[{ label: "Overview", href: "/" }, { label: "Catalog" }]}
        actions={
          <button
            type="button"
            className="btn"
            disabled={busy || connectionState !== "connected"}
            onClick={() => void loadCatalog()}
          >
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      {apiKey && connectionState === "connected" && (
        <article className="focus-block">
          <h2>
            <Plus aria-hidden /> Add Catalog Entry
          </h2>
          <form className="form-stack" onSubmit={(e) => void createItem(e)}>
            <div className="three-col-grid">
              <label>
                Title
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Book, movie, game, or course title"
                  required
                />
              </label>
              <label>
                Domain
                <select value={domain} onChange={(e) => setDomain(e.target.value)}>
                  {DOMAINS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="row">
              <label style={{ flexDirection: "row", alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                Publicly visible
              </label>
              <button className="btn primary" type="submit" disabled={busy}>
                Save Entry
              </button>
            </div>
          </form>
        </article>
      )}

      <article className="focus-block">
        <div className="row">
          <input
            type="search"
            aria-label="Search catalog"
            placeholder="Search catalog items..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ maxWidth: 320 }}
          />
          <select
            aria-label="Filter by domain"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            style={{ maxWidth: 180 }}
          >
            <option value="all">All domains</option>
            {DOMAINS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p role="alert" className="inline-error">
            {error}
          </p>
        )}

        {visible.length === 0 ? (
          <p className="muted-copy">
            {connectionState === "connected"
              ? "No catalog items stored in the database yet."
              : "Connect your live backend to load catalog entries."}
          </p>
        ) : (
          <div className="grouped-list">
            {visible.map((item) => (
              <div className="grouped-row" key={item.id}>
                <Layers aria-hidden />
                <div>
                  <strong>{item.title}</strong>
                  <div className="muted-copy">
                    {item.domain} · {item.status}
                  </div>
                </div>
                <div className="row" style={{ marginLeft: "auto" }}>
                  <StatusPill
                    tone={item.is_public === false ? "neutral" : "ok"}
                    label={item.is_public === false ? "Private" : "Public"}
                  />
                  {apiKey && (
                    <button
                      type="button"
                      className="btn"
                      aria-label={`Delete ${item.title}`}
                      disabled={busy}
                      onClick={() => void removeItem(item.id)}
                    >
                      <Trash2 aria-hidden />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
