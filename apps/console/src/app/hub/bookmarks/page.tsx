"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, Check, Plus, RefreshCw, Star, Trash2 } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";

type BookmarkItem = {
  id: string;
  title: string;
  url: string;
  description?: string;
  tags: string[];
  is_read?: boolean;
  is_favorite?: boolean;
  deleted_at?: string | null;
};

export default function BookmarksPage() {
  const { apiFetch, apiKey, refreshMetrics } = useNexus();
  const loadSeqRef = useRef(0);
  const [items, setItems] = useState<BookmarkItem[]>([]);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [enrich, setEnrich] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const seq = ++loadSeqRef.current;
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<BookmarkItem[]>("/v1/hub/bookmarks?limit=100", {
        requireKey: true,
      });
      if (seq !== loadSeqRef.current) return;
      if (!res.ok) {
        setError(res.error || "Failed to load bookmarks.");
        return;
      }
      setItems((Array.isArray(res.data) ? res.data : []).filter((b) => !b.deleted_at));
    } finally {
      if (seq === loadSeqRef.current) setBusy(false);
    }
  }

  useEffect(() => {
    if (apiKey) void load();
  }, [apiKey]);

  async function createBookmark(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<BookmarkItem>(
        `/v1/hub/bookmarks${enrich ? "?auto_enrich=true" : ""}`,
        {
          method: "POST",
          requireKey: true,
          body: {
            title: title.trim(),
            url: url.trim(),
            description: description.trim(),
            tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
          },
        },
      );
      if (!res.ok) {
        setError(res.error || "Failed to save bookmark.");
        return;
      }
      loadSeqRef.current++;
      if (res.data) {
        setItems((prev) => [res.data!, ...prev.filter((b) => b.id !== res.data!.id)]);
      }
      setTitle("");
      setUrl("");
      setDescription("");
      setTags("");
      setEnrich(false);
      void refreshMetrics();
    } finally {
      setBusy(false);
    }
  }

  async function patchBookmark(id: string, patch: Record<string, unknown>) {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<BookmarkItem>(`/v1/hub/bookmarks/${id}`, {
        method: "PATCH",
        requireKey: true,
        body: patch,
      });
      if (!res.ok) {
        setError(res.error || "Failed to update bookmark.");
        return;
      }
      loadSeqRef.current++;
      if (res.data) {
        setItems((prev) => prev.map((b) => (b.id === id ? res.data! : b)));
      }
    } finally {
      setBusy(false);
    }
  }

  async function softDelete(id: string) {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch(`/v1/hub/bookmarks/${id}`, {
        method: "DELETE",
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Failed to delete bookmark.");
        return;
      }
      loadSeqRef.current++;
      setItems((prev) => prev.filter((b) => b.id !== id));
      void refreshMetrics();
    } finally {
      setBusy(false);
    }
  }

  const visible = items.filter((b) =>
    `${b.title} ${b.url} ${b.description || ""} ${b.tags.join(" ")}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Personal Hub"
        title="Bookmarks"
        description="Private saved links with optional server-side metadata enrichment and soft-delete recovery."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Personal Hub", href: "/hub" },
          { label: "Bookmarks" },
        ]}
        actions={
          <button type="button" className="btn" disabled={busy || !apiKey} onClick={() => void load()}>
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      <AuthGate scopeHint="hub:read, hub:write">
        <article className="focus-block">
          <h2>
            <Plus aria-hidden /> Save Bookmark
          </h2>
          <form className="form-stack" onSubmit={(e) => void createBookmark(e)}>
            <div className="two-col-grid">
              <label>
                Title
                <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={300} />
              </label>
              <label>
                URL
                <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" required />
              </label>
            </div>
            <div className="two-col-grid">
              <label>
                Description
                <input value={description} onChange={(e) => setDescription(e.target.value)} />
              </label>
              <label>
                Tags (comma separated)
                <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="research, api" />
              </label>
            </div>
            <div className="row">
              <label style={{ flexDirection: "row", alignItems: "center" }}>
                <input type="checkbox" checked={enrich} onChange={(e) => setEnrich(e.target.checked)} />
                Fetch missing description from site
              </label>
              <button className="btn primary" type="submit" disabled={busy}>
                Save Bookmark
              </button>
            </div>
          </form>
        </article>

        <article className="focus-block">
          <div className="card-head">
            <h2>
              <Bookmark aria-hidden /> Saved ({visible.length})
            </h2>
            <input
              type="search"
              aria-label="Search bookmarks"
              placeholder="Search bookmarks..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ maxWidth: 260 }}
            />
          </div>
          {error && <p role="alert" className="inline-error">{error}</p>}
          {visible.length === 0 ? (
            <p className="muted-copy">No bookmarks found in your database.</p>
          ) : (
            <div className="grouped-list">
              {visible.map((b) => (
                <div className="grouped-row" key={b.id}>
                  <div>
                    <a href={b.url} target="_blank" rel="noopener noreferrer">
                      <strong>{b.title}</strong>
                    </a>
                    <div className="muted-copy">
                      {b.description || b.url} {b.tags.map((t) => `#${t}`).join(" ")}
                    </div>
                  </div>
                  <div className="row" style={{ marginLeft: "auto" }}>
                    <button
                      type="button"
                      className="btn"
                      aria-pressed={Boolean(b.is_favorite)}
                      onClick={() => void patchBookmark(b.id, { is_favorite: !b.is_favorite })}
                    >
                      <Star aria-hidden /> {b.is_favorite ? "Starred" : "Star"}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void patchBookmark(b.id, { is_read: !b.is_read })}
                    >
                      <Check aria-hidden /> {b.is_read ? "Read" : "Unread"}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={`Delete ${b.title}`}
                      onClick={() => void softDelete(b.id)}
                    >
                      <Trash2 aria-hidden />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </AuthGate>
    </div>
  );
}
