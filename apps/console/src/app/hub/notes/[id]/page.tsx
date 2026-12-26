"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { History, RotateCcw, Save, Trash2 } from "lucide-react";
import { useNexus } from "../../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../../components/StateViews";

type NoteDetail = {
  id: string;
  title: string;
  content_md: string;
  tags: string[];
  version: number;
  is_pinned?: boolean;
};

type Revision = { version: number; content_md: string; created_at?: string };

export default function NoteDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params?.id || "");
  const { apiFetch, apiKey, refreshMetrics } = useNexus();
  const loadSeqRef = useRef(0);

  const [note, setNote] = useState<NoteDetail | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  const isDirty = Boolean(
    note && (title !== note.title || content !== note.content_md),
  );

  async function load() {
    if (!id) return;
    const seq = ++loadSeqRef.current;
    setError("");
    setLoading(true);
    try {
      const [nRes, rRes] = await Promise.all([
        apiFetch<NoteDetail>(`/v1/hub/notes/${id}`, { requireKey: true }),
        apiFetch<Revision[]>(`/v1/hub/notes/${id}/revisions`, { requireKey: true }),
      ]);
      if (seq !== loadSeqRef.current) return;
      if (!nRes.ok || !nRes.data) {
        setError(nRes.error || "Note not found.");
        return;
      }
      setNote(nRes.data);
      setTitle(nRes.data.title);
      setContent(nRes.data.content_md);
      setRevisions(Array.isArray(rRes.data) ? rRes.data : []);
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }

  useEffect(() => {
    if (apiKey && id) void load();
  }, [apiKey, id]);

  // Warn before accidentally closing/reloading with unsaved Markdown edits.
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  async function saveChanges(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSavedMsg("");
    setBusy(true);
    try {
      const res = await apiFetch(`/v1/hub/notes/${id}`, {
        method: "PATCH",
        requireKey: true,
        body: { title: title.trim(), content_md: content },
      });
      if (!res.ok) {
        setError(res.error || "Failed to update note.");
        return;
      }
      setSavedMsg("Saved new revision.");
      await load();
    } finally {
      setBusy(false);
    }
  }

  function restoreRevision(rev: Revision) {
    setContent(rev.content_md);
    setSavedMsg(
      `Loaded Version ${rev.version} into the editor. Save Revision to commit it.`,
    );
  }

  async function deleteNote() {
    if (!confirm("Delete this note and hide its revision history?")) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/v1/hub/notes/${id}`, {
        method: "DELETE",
        requireKey: true,
      });
      if (res.ok) {
        void refreshMetrics();
        router.push("/hub/notes");
      } else {
        setError(res.error || "Delete failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={note ? `Version ${note.version}` : "Note Detail"}
        title={note ? note.title : "Note"}
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Personal Hub", href: "/hub" },
          { label: "Notes", href: "/hub/notes" },
          { label: note ? note.title : id },
        ]}
      />

      <AuthGate scopeHint="hub:read, hub:write">
        {loading && !note && (
          <p role="status" className="muted-copy">
            Loading note…
          </p>
        )}
        {error && <p role="alert" className="inline-error">{error}</p>}
        {note && (
          <article className="focus-block">
            <form className="form-stack" onSubmit={(e) => void saveChanges(e)}>
              <label htmlFor="note-detail-title">Title</label>
              <input
                id="note-detail-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <label htmlFor="note-detail-content">Markdown Content</label>
              <textarea
                id="note-detail-content"
                rows={10}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
              <div className="row">
                <button className="btn primary" type="submit" disabled={busy}>
                  <Save aria-hidden /> Save Revision
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => void deleteNote()}
                >
                  <Trash2 aria-hidden /> Delete Note
                </button>
                {isDirty && (
                  <span role="status" className="muted-copy">
                    Unsaved changes
                  </span>
                )}
                {!isDirty && savedMsg && (
                  <span role="status" className="muted-copy">
                    {savedMsg}
                  </span>
                )}
              </div>
              {isDirty && savedMsg && (
                <p role="status" className="muted-copy">
                  {savedMsg}
                </p>
              )}
            </form>
          </article>
        )}

        <article className="focus-block">
          <h2>
            <History aria-hidden /> Revision History ({revisions.length})
          </h2>
          {revisions.length === 0 ? (
            <p className="muted-copy">No prior revisions recorded yet.</p>
          ) : (
            revisions.map((r) => (
              <div key={r.version} className="form-stack">
                <div className="row">
                  <strong>Version {r.version}</strong>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => restoreRevision(r)}
                  >
                    <RotateCcw aria-hidden /> Restore to editor
                  </button>
                </div>
                <pre>{r.content_md}</pre>
              </div>
            ))
          )}
        </article>
      </AuthGate>
    </div>
  );
}
