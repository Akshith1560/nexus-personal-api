"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, NotebookPen, Pin, Plus, RefreshCw } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";

type NoteItem = {
  id: string;
  title: string;
  content_md: string;
  tags: string[];
  version: number;
  is_pinned?: boolean;
};

export default function NotesPage() {
  const { apiFetch, apiKey, refreshMetrics } = useNexus();
  const loadSeqRef = useRef(0);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<NoteItem[]>("/v1/hub/notes?limit=100", {
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Failed to load notes.");
        return;
      }
      setNotes(Array.isArray(res.data) ? res.data : []);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (apiKey) void load();
  }, [apiKey]);

  async function createNote(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<NoteItem>("/v1/hub/notes", {
        method: "POST",
        requireKey: true,
        body: {
          title: title.trim(),
          content_md: content,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        },
      });
      if (!res.ok) {
        setError(res.error || "Failed to save note.");
        return;
      }
      setTitle("");
      setContent("");
      setTags("");
      loadSeqRef.current++;
      if (res.data) setNotes((prev) => [res.data!, ...prev.filter((n) => n.id !== res.data!.id)]);
      void refreshMetrics();
    } finally {
      setBusy(false);
    }
  }

  const visible = notes.filter((n) =>
    `${n.title} ${n.content_md} ${n.tags.join(" ")}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Personal Hub"
        title="Notes"
        description="Private Markdown notes with versioned revision history. Click any note to open its dedicated detail and revision view."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Personal Hub", href: "/hub" },
          { label: "Notes" },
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
            <Plus aria-hidden /> New Note
          </h2>
          <form className="form-stack" onSubmit={(e) => void createNote(e)}>
            <div className="two-col-grid">
              <label>
                Title
                <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={300} />
              </label>
              <label>
                Tags
                <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="architecture, ideas" />
              </label>
            </div>
            <label>
              Markdown Content
              <textarea rows={5} value={content} onChange={(e) => setContent(e.target.value)} />
            </label>
            <div className="row">
              <button className="btn primary" type="submit" disabled={busy}>
                Save Note
              </button>
            </div>
          </form>
        </article>

        <article className="focus-block">
          <div className="card-head">
            <h2>
              <NotebookPen aria-hidden /> All Notes ({visible.length})
            </h2>
            <input
              type="search"
              aria-label="Search notes"
              placeholder="Search notes..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ maxWidth: 260 }}
            />
          </div>
          {error && <p role="alert" className="inline-error">{error}</p>}
          {visible.length === 0 ? (
            <p className="muted-copy">No notes stored yet.</p>
          ) : (
            <div className="grouped-list">
              {visible.map((n) => (
                <Link className="grouped-row" key={n.id} href={`/hub/notes/${n.id}`}>
                  <div>
                    <strong>
                      {n.is_pinned ? <Pin className="inline-icon" aria-hidden /> : null}{" "}
                      {n.title}
                    </strong>
                    <div className="muted-copy">
                      Version {n.version} {n.tags.map((t) => `#${t}`).join(" ")}
                    </div>
                  </div>
                  <ChevronRight style={{ marginLeft: "auto" }} aria-hidden />
                </Link>
              ))}
            </div>
          )}
        </article>
      </AuthGate>
    </div>
  );
}
