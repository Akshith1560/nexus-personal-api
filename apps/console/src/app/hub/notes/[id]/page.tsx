"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { History, Save, Trash2 } from "lucide-react";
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
  const { apiFetch, apiKey, refreshAll } = useNexus();

  const [note, setNote] = useState<NoteDetail | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  async function load() {
    if (!id) return;
    setError("");
    setBusy(true);
    try {
      const [nRes, rRes] = await Promise.all([
        apiFetch<NoteDetail>(`/v1/hub/notes/${id}`, { requireKey: true }),
        apiFetch<Revision[]>(`/v1/hub/notes/${id}/revisions`, { requireKey: true }),
      ]);
      if (!nRes.ok || !nRes.data) {
        setError(nRes.error || "Note not found.");
        return;
      }
      setNote(nRes.data);
      setTitle(nRes.data.title);
      setContent(nRes.data.content_md);
      setRevisions(Array.isArray(rRes.data) ? rRes.data : []);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (apiKey && id) void load();
  }, [apiKey, id]);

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

  async function deleteNote() {
    if (!confirm("Delete this note and hide its revision history?")) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/v1/hub/notes/${id}`, {
        method: "DELETE",
        requireKey: true,
      });
      if (res.ok) {
        await refreshAll();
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
        {error && <p role="alert" className="inline-error">{error}</p>}
        {note && (
          <article className="focus-block">
            <form className="form-stack" onSubmit={(e) => void saveChanges(e)}>
              <label>
                Title
                <input value={title} onChange={(e) => setTitle(e.target.value)} required />
              </label>
              <label>
                Markdown Content
                <textarea rows={10} value={content} onChange={(e) => setContent(e.target.value)} />
              </label>
              <div className="row">
                <button className="btn primary" type="submit" disabled={busy}>
                  <Save aria-hidden /> Save Revision
                </button>
                <button type="button" className="btn" disabled={busy} onClick={() => void deleteNote()}>
                  <Trash2 aria-hidden /> Delete Note
                </button>
                {savedMsg && <span className="muted-copy">{savedMsg}</span>}
              </div>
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
                <strong>Version {r.version}</strong>
                <pre>{r.content_md}</pre>
              </div>
            ))
          )}
        </article>
      </AuthGate>
    </div>
  );
}
