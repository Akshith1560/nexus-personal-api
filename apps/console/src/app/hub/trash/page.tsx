"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { useNexus } from "../../../lib/nexus-context";
import { AuthGate, PageHeader } from "../../../components/StateViews";

type DeletedBookmark = {
  id: string;
  title: string;
  url: string;
  deleted_at?: string | null;
};

export default function TrashPage() {
  const { apiFetch, apiKey, refreshMetrics } = useNexus();
  const loadSeqRef = useRef(0);
  const [items, setItems] = useState<DeletedBookmark[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function loadTrash() {
    const seq = ++loadSeqRef.current;
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<DeletedBookmark[]>(
        "/v1/hub/bookmarks?limit=100&include_deleted=true",
        { requireKey: true },
      );
      if (seq !== loadSeqRef.current) return;
      if (!res.ok) {
        setError(res.error || "Failed to load deleted records.");
        return;
      }
      setItems((Array.isArray(res.data) ? res.data : []).filter((b) => Boolean(b.deleted_at)));
    } finally {
      if (seq === loadSeqRef.current) setBusy(false);
    }
  }

  useEffect(() => {
    if (apiKey) void loadTrash();
  }, [apiKey]);

  async function restore(id: string) {
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch(`/v1/hub/bookmarks/${id}/restore`, {
        method: "POST",
        requireKey: true,
      });
      if (!res.ok) {
        setError(res.error || "Restore failed.");
        return;
      }
      loadSeqRef.current++;
      setItems((prev) => prev.filter((item) => item.id !== id));
      void refreshMetrics();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Personal Hub"
        title="Trash & Restore"
        description="Inspect and restore soft-deleted Personal Hub bookmarks."
        breadcrumbs={[
          { label: "Overview", href: "/" },
          { label: "Personal Hub", href: "/hub" },
          { label: "Trash" },
        ]}
        actions={
          <button type="button" className="btn" disabled={busy || !apiKey} onClick={() => void loadTrash()}>
            <RefreshCw aria-hidden /> Refresh
          </button>
        }
      />

      <AuthGate scopeHint="hub:read, hub:write">
        <article className="focus-block">
          <h2>
            <Trash2 aria-hidden /> Soft-Deleted Bookmarks ({items.length})
          </h2>
          {error && <p role="alert" className="inline-error">{error}</p>}
          {items.length === 0 ? (
            <p className="muted-copy">Trash is empty.</p>
          ) : (
            <div className="grouped-list">
              {items.map((item) => (
                <div className="grouped-row" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <div className="muted-copy">{item.url}</div>
                  </div>
                  <button
                    type="button"
                    className="btn primary"
                    style={{ marginLeft: "auto" }}
                    disabled={busy}
                    onClick={() => void restore(item.id)}
                  >
                    <RotateCcw aria-hidden /> Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </article>
      </AuthGate>
    </div>
  );
}
