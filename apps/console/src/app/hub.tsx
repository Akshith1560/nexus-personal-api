"use client";
import { useState, useEffect } from "react";
import {
  Bookmark,
  NotebookPen,
  Star,
  Pin,
  Check,
  Trash2,
  RotateCcw,
  History,
  Pencil,
  Plus,
} from "lucide-react";
import { Expenses } from "./expenses";
import { Transfer } from "./transfer";
import { Habits } from "./habits";
import { CalendarCheck } from "lucide-react";
import { base, demo } from "../lib/env";

type Kind = "bookmarks" | "notes";
type Revision = { version: number; content_md: string };
type Entry = {
  id: string;
  title: string;
  tags: string[];
  url?: string;
  description?: string;
  content_md?: string;
  version?: number;
  is_read?: boolean;
  is_favorite?: boolean;
  is_pinned?: boolean;
  deleted_at?: string | null;
};
type Draft = Partial<Entry>;
type Result = {
  data: Entry[];
  meta: { pagination: { next_cursor: string | null } };
};
const path = "/v1/hub/";
export function Hub({ secret }: { secret: string }) {
  const [panel, switchPanel] = useState<
    "entries" | "habits" | "expenses" | "transfer"
  >("entries");
  const habits = panel === "habits";
  const entries = panel === "entries";
  const [kind, choose] = useState<Kind>("bookmarks");
  const [samples, setSamples] = useState<Record<Kind, Entry[]>>({
    bookmarks: [],
    notes: [],
  });
  const [history, setHistory] = useState<Record<string, Revision[]>>({});
  const [remote, setRemote] = useState<Entry[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [query, search] = useState("");
  const [filter, select] = useState("All");
  const [draft, edit] = useState<Draft | null>(null);
  const [versions, show] = useState<{ id: string; items: Revision[] } | null>(
    null,
  );
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const marks = kind === "bookmarks";
  const noun = marks ? "bookmark" : "note";
  const rows = demo ? samples[kind] : remote;
  const visible = rows.filter((x) => {
    if (filter === "Trash" ? !x.deleted_at : !!x.deleted_at) return false;
    if (filter === "Unread" && x.is_read) return false;
    if (filter === "Favorites" && !x.is_favorite) return false;
    if (filter === "Pinned" && !x.is_pinned) return false;
    return [x.title, ...x.tags, x.url, x.description, x.content_md]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  });
  async function api(suffix: string, method = "GET", data?: Draft) {
    const res = await fetch(base + path + kind + suffix, {
      method,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        "X-API-Key": secret,
        ...(data ? { "Content-Type": "application/json" } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    const json = await res.json();
    if (!res.ok) throw Error(json.detail || "Hub request failed");
    return json;
  }
  async function task(fn: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Try again");
    } finally {
      wait(false);
    }
  }
  async function load(next?: string) {
    const result: Result = await api(
      "?limit=50&include_deleted=" +
        marks +
        (next ? "&cursor=" + encodeURIComponent(next) : ""),
    );
    setRemote((prev) => (next ? [...prev, ...result.data] : result.data));
    setCursor(result.meta.pagination.next_cursor);
  }
  useEffect(() => {
    if (!demo) void task(() => load());
  }, [kind]);
  function change(next: Kind) {
    if (next === kind) return;
    choose(next);
    setRemote([]);
    setCursor(null);
    select("All");
    search("");
    show(null);
    edit(null);
    fail("");
  }
  function save(data: Draft, old?: Draft, action = "save", enrich = false) {
    void task(async () => {
      const id = old?.id ?? crypto.randomUUID();
      const deleting = action === "delete",
        restoring = action === "restore";
      let row: Entry;
      if (demo) {
        if (!marks && old?.id && !deleting)
          setHistory((prev) => ({
            ...prev,
            [id]: [
              { version: old.version ?? 1, content_md: old.content_md ?? "" },
              ...(prev[id] ?? []),
            ],
          }));
        row = {
          id,
          title: "",
          tags: [],
          ...old,
          ...data,
          deleted_at: deleting ? new Date().toISOString() : null,
          version: (old?.version ?? 0) + 1,
        };
      } else {
        const result = await api(
          old?.id
            ? "/" + id + (restoring ? "/restore" : "")
            : enrich
              ? "?auto_enrich=true"
              : "",
          deleting ? "DELETE" : restoring || !old?.id ? "POST" : "PATCH",
          deleting || restoring ? undefined : data,
        );
        row = deleting
          ? ({ ...old, deleted_at: new Date().toISOString() } as Entry)
          : result.data;
      }
      const updated = old?.id
        ? rows.map((x) => (x.id === id ? row : x))
        : [row, ...rows];
      if (demo) setSamples((prev) => ({ ...prev, [kind]: updated }));
      else setRemote(updated);
      edit(null);
      show(null);
      if (!old?.id || restoring) {
        select("All");
        search("");
      }
    });
  }
  return (
    <section className="hub">
      <div className="row">
        {(["bookmarks", "notes"] as const).map((k) => (
          <button
            key={k}
            disabled={busy}
            aria-pressed={entries && kind === k}
            onClick={() => {
              switchPanel("entries");
              change(k);
            }}
          >
            {k === "bookmarks" ? <Bookmark /> : <NotebookPen />}
            {k === "bookmarks" ? "Bookmarks" : "Notes"}
          </button>
        ))}
        <button
          disabled={busy}
          aria-pressed={habits}
          onClick={() => switchPanel("habits")}
        >
          <CalendarCheck />
          Habits
        </button>
        <button
          disabled={busy}
          aria-pressed={panel === "expenses"}
          onClick={() => switchPanel("expenses")}
        >
          Expenses
        </button>
        {!demo && (
          <button
            disabled={busy}
            aria-pressed={panel === "transfer"}
            onClick={() => switchPanel("transfer")}
          >
            Transfer
          </button>
        )}
        {entries && (
          <button
            className="primary"
            disabled={busy}
            onClick={() => {
              edit({});
              show(null);
            }}
          >
            <Plus />
            New {noun}
          </button>
        )}
      </div>
      {(demo || panel === "expenses") && (
        <div hidden={panel !== "expenses"}>
          <Expenses secret={secret} />
        </div>
      )}
      {panel === "transfer" && (
        <Transfer
          secret={secret}
          onImported={() => {
            edit(null);
            show(null);
            void task(() => load());
          }}
        />
      )}
      {(demo || habits) && (
        <div hidden={!habits}>
          <Habits secret={secret} />
        </div>
      )}
      {entries && (
        <>
          {error && (
            <p role="alert">
              {error}{" "}
              {!demo && (
                <button onClick={() => task(() => load())}>Reload</button>
              )}
            </p>
          )}
          {draft && (
            <form
              className="editor"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const title = String(form.get("title")).trim();
                const tags = String(form.get("tags"))
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean);
                if (!title) {
                  fail("Enter a title.");
                  return;
                }
                const url = String(form.get("url"));
                if (marks) {
                  try {
                    const link = new URL(url);
                    if (
                      !["http:", "https:"].includes(link.protocol) ||
                      link.username ||
                      link.password
                    )
                      throw Error();
                  } catch {
                    fail("Enter an HTTP or HTTPS URL without credentials.");
                    return;
                  }
                }
                save(
                  {
                    title,
                    tags,
                    ...(marks
                      ? { url, description: String(form.get("body")) }
                      : { content_md: String(form.get("body")) }),
                  },
                  draft,
                  "save",
                  form.has("enrich"),
                );
              }}
              key={draft.id ?? "new"}
            >
              <label>
                Title
                <input
                  name="title"
                  required
                  maxLength={300}
                  defaultValue={draft.title}
                />
              </label>
              {marks && (
                <label>
                  URL
                  <input
                    name="url"
                    type="url"
                    required
                    placeholder="https://"
                    defaultValue={draft.url}
                  />
                </label>
              )}
              <label>
                {marks ? "Description" : "Markdown"}
                <textarea
                  name="body"
                  rows={marks ? 3 : 7}
                  maxLength={marks ? 4000 : 100000}
                  defaultValue={marks ? draft.description : draft.content_md}
                />
              </label>
              <label>
                Tags
                <input
                  name="tags"
                  placeholder="Comma separated"
                  defaultValue={draft.tags?.join(", ")}
                />
              </label>
              {marks && !demo && !draft.id && (
                <label>
                  <input type="checkbox" name="enrich" />
                  Fetch missing description from this site
                </label>
              )}
              <div className="row">
                <button className="primary" disabled={busy}>
                  Save {noun}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    edit(null);
                    fail("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          {!draft && (
            <>
              <div className="row filters">
                <input
                  type="search"
                  aria-label="Search loaded entries"
                  placeholder="Search loaded entries"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label="Filter entries"
                  value={filter}
                  onChange={(e) => select(e.target.value)}
                >
                  {(marks
                    ? ["All", "Favorites", "Unread", "Trash"]
                    : ["All", "Pinned"]
                  ).map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </div>
              {busy && <p role="status">Updating Hub…</p>}
              {!visible.length && !busy && !error && (
                <p>
                  {query || filter !== "All"
                    ? "No matches in this view."
                    : "No " + kind + " yet."}
                </p>
              )}
              {visible.map((x) => (
                <article key={x.id}>
                  <h2>
                    {x.url ? (
                      <a href={x.url} target="_blank" rel="noopener noreferrer">
                        {x.title}
                      </a>
                    ) : (
                      x.title
                    )}
                  </h2>
                  <p>
                    {x.url ? new URL(x.url).hostname : "Version " + x.version}{" "}
                    {x.tags.map((t) => " #" + t).join("")}
                  </p>
                  {(x.content_md || x.description) && (
                    <p className="textbody">{x.content_md || x.description}</p>
                  )}
                  <div className="row">
                    {x.deleted_at ? (
                      <button
                        disabled={busy}
                        onClick={() => save({}, x, "restore")}
                      >
                        <RotateCcw />
                        Restore
                      </button>
                    ) : (
                      <>
                        <button disabled={busy} onClick={() => edit(x)}>
                          <Pencil />
                          Edit
                        </button>
                        <button
                          disabled={busy}
                          aria-pressed={!!(marks ? x.is_favorite : x.is_pinned)}
                          onClick={() =>
                            save(
                              marks
                                ? { is_favorite: !x.is_favorite }
                                : { is_pinned: !x.is_pinned },
                              x,
                            )
                          }
                        >
                          {marks ? <Star /> : <Pin />}
                          {marks ? "Favorite" : "Pin"}
                        </button>
                        {marks ? (
                          <button
                            disabled={busy}
                            onClick={() => save({ is_read: !x.is_read }, x)}
                          >
                            <Check />
                            {x.is_read ? "Mark unread" : "Mark read"}
                          </button>
                        ) : (
                          <button
                            disabled={busy}
                            onClick={() =>
                              task(async () =>
                                show(
                                  versions?.id === x.id
                                    ? null
                                    : {
                                        id: x.id,
                                        items: demo
                                          ? (history[x.id] ?? [])
                                          : (
                                              await api(
                                                "/" + x.id + "/revisions",
                                              )
                                            ).data,
                                      },
                                ),
                              )
                            }
                          >
                            <History />
                            History
                          </button>
                        )}
                        <button
                          disabled={busy}
                          aria-label={"Delete " + x.title}
                          onClick={() => {
                            if (
                              marks ||
                              confirm("Delete this note and hide its history?")
                            )
                              save({}, x, "delete");
                          }}
                        >
                          <Trash2 />
                        </button>
                      </>
                    )}
                  </div>
                  {versions?.id === x.id &&
                    (versions.items.length ? (
                      versions.items.map((v) => (
                        <pre key={v.version}>
                          Version {v.version}
                          {"\n"}
                          {v.content_md}
                        </pre>
                      ))
                    ) : (
                      <p>No previous versions.</p>
                    ))}
                </article>
              ))}
              {cursor && (
                <button
                  disabled={busy}
                  onClick={() => task(() => load(cursor))}
                >
                  Load more
                </button>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
