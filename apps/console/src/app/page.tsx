"use client";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Bookmark,
  Box,
  ChevronRight,
  Command,
  KeyRound,
  Layers,
  LayoutGrid,
  Play,
  Radio,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { base, demo } from "../lib/env";
import { AiStudio } from "./ai";
import { Art } from "./art";
import { Hub } from "./hub";

const paths = [
  "/health",
  "/ready",
  "/v1/profile",
  "/v1/profile/status",
  "/v1/catalog",
  "/v1/catalog/stats",
  "/v1/system/metrics",
];
const navigation = [
  "Overview",
  "Playground",
  "API keys",
  "Catalog",
  "Hub",
  "AI",
];
const icons = [LayoutGrid, Terminal, KeyRound, Layers, Bookmark, Sparkles];
const states = ["offline", "coding", "building", "gaming", "listening", "away"];
type Entry = { id: string; title: string; domain: string; status: string };
type Key = {
  id: string;
  name: string;
  key_prefix: string;
  revoked_at?: string;
};
const examples = ["Portal", "Arrival", "The Hobbit"].map((title, i) => ({
  id: String(i),
  title,
  domain: ["games", "movies", "books"][i],
  status: "planned",
}));

export default function Home() {
  const [tab, go] = useState(0),
    [mode, setMode] = useState("light"),
    [glass, setGlass] = useState("regular"),
    [art, setArt] = useState(true);
  const [secret, setSecret] = useState(""),
    [keys, setKeys] = useState<Key[]>([]),
    [fresh, setFresh] = useState(""),
    [items, setItems] = useState<Entry[]>(demo ? examples : []);
  const [state, setState] = useState("offline"),
    [health, setHealth] = useState(demo ? "Simulated" : "Connecting"),
    [latency, setLatency] = useState("—");
  const [path, setPath] = useState(paths[0]),
    [output, setOutput] = useState(""),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false),
    [offline, setOffline] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panel, setPanel] = useState(""),
    dialog = useRef<HTMLDialogElement>(null);

  function open(name: string) {
    setPanel(name);
    setPanelOpen(true);
    dialog.current?.showModal();
  }
  function select(i: number) {
    go(i);
    setFresh("");
    fail("");
    dialog.current?.close();
  }
  async function request(url: string, method = "GET", body?: object) {
    const res = await fetch(base + url, {
      method,
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
      headers: {
        ...((secret && url.startsWith("/v1/auth")) ||
        (secret && url.startsWith("/v1/system")) ||
        (secret && method !== "GET")
          ? { "X-API-Key": secret }
          : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    if (!res.ok) throw Error(json.detail || "Request failed");
    return json.data;
  }
  async function run(action: () => Promise<void>) {
    fail("");
    setBusy(true);
    try {
      await action();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Connection failed");
    } finally {
      setBusy(false);
    }
  }
  async function sync() {
    if (demo) {
      setHealth("Simulated");
      setLatency("12 ms");
      return;
    }
    const start = performance.now();
    try {
      await request("/health");
      setLatency(Math.round(performance.now() - start) + " ms");
      setHealth("Operational");
    } catch (e) {
      setHealth("Unavailable");
      setLatency("—");
      throw e;
    }
    const [presence, catalog] = await Promise.all([
      request(paths[3]),
      request(paths[4] + "?limit=100"),
    ]);
    setState(presence.state);
    setItems(catalog);
  }

  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open("Jump to");
      }
    }
    function network() {
      setOffline(!navigator.onLine);
    }
    network();
    window.addEventListener("keydown", keyboard);
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    void run(sync);
    return () => {
      window.removeEventListener("keydown", keyboard);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
    };
  }, []);

  function play(url: string) {
    setPath(url);
    setOutput("");
    select(1);
  }

  const sample = [
    { status: "ok" },
    { status: "ok" },
    { display_name: "Nexus", skills: ["Python", "TypeScript"] },
    { state },
    items,
    { total: items.length, by_status: { planned: items.length } },
    { version: "1.0.0", ai_provider: "mock", storage_mode: "memory" },
  ];

  const access =
    !demo && !secret ? (
      <button onClick={() => open("Settings")}>
        Connect API key <ChevronRight />
      </button>
    ) : null;

  return (
    <div className="shell" data-theme={mode} data-glass={glass}>
      <div className="topbar">
        <header>
          <button className="brand" onClick={() => select(0)}>
            <span className="brand-mark" aria-hidden="true">
              <Box />
            </span>
            NEXUS
          </button>
          <nav aria-label="Primary navigation">
            {navigation.map((name, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={name}
                  aria-current={tab === i ? "page" : undefined}
                  onClick={() => select(i)}
                >
                  <Icon />
                  {name}
                </button>
              );
            })}
          </nav>
          <div className="tools">
            <button aria-label="Command menu" onClick={() => open("Jump to")}>
              <Command /> K
            </button>
            <button aria-label="Settings" onClick={() => open("Settings")}>
              <SlidersHorizontal />
            </button>
          </div>
        </header>
      </div>

      <main id="main">
        {offline && <p role="status">Offline · Showing last loaded data</p>}
        {error && (
          <p role="alert">
            {error} <button onClick={() => fail("")}>Dismiss</button>
          </p>
        )}

        {tab === 0 ? (
          <>
            <section className="hero">
              <div>
                <small>
                  <i />
                  {demo ? "Demo workspace" : "Live workspace"} · Nexus One
                </small>
                <h1>Personal API</h1>
                <p>
                  One flagship control center for your services, scoped keys,
                  private Hub, and AI workflows.
                </p>
                <div className="row">
                  <button className="primary" onClick={() => play(paths[0])}>
                    <Terminal /> Open playground
                  </button>
                  <button
                    className="secondary-stage"
                    onClick={() => select(2)}
                  >
                    Manage keys <ArrowUpRight />
                  </button>
                </div>
              </div>
              <Art enabled={art} />
            </section>

            <div className="gridbox">
              <article>
                <h2>
                  <Activity /> API health
                  <button
                    aria-label="Refresh health"
                    disabled={busy}
                    onClick={() => run(sync)}
                  >
                    <RefreshCw />
                  </button>
                </h2>
                <strong>{health}</strong>
                <p>Response time · {latency}</p>
              </article>
              <article>
                <h2>
                  <Radio /> Live status
                  <button
                    aria-label="Edit status"
                    onClick={() => open("Live status")}
                  >
                    <ArrowUpRight />
                  </button>
                </h2>
                <strong>{state}</strong>
                <p>Public profile presence</p>
              </article>
              <article>
                <h2>
                  <Layers /> Catalog
                  <button aria-label="View catalog" onClick={() => select(3)}>
                    <ArrowUpRight />
                  </button>
                </h2>
                <strong>
                  {items.length} {items.length === 1 ? "item" : "items"}
                </strong>
                <p>Public collection · first 100</p>
              </article>
            </div>

            <div className="section-header">
              <h2 className="section">Explore the ecosystem</h2>
            </div>
            <div className="showcase-grid">
              <div className="showcase-tile">
                <div>
                  <small>Private Workspace</small>
                  <h3>Personal Hub</h3>
                  <p>
                    Bookmarks with optional metadata reads, versioned Markdown
                    notes, 90-day habit heatmaps, and multi-currency expenses.
                  </p>
                </div>
                <div className="row">
                  <button className="primary" onClick={() => select(4)}>
                    Open Hub <ChevronRight />
                  </button>
                </div>
              </div>
              <div className="showcase-tile">
                <div>
                  <small>Phase 7 · Mock-First</small>
                  <h3>Nexus AI &amp; System</h3>
                  <p>
                    Scoped completions, immutable prompt versions, redacted
                    usage accounting, and live system metrics.
                  </p>
                </div>
                <div className="row">
                  <button className="primary" onClick={() => select(5)}>
                    Launch AI Studio <ChevronRight />
                  </button>
                </div>
              </div>
            </div>

            <div className="section-header">
              <h2 className="section">Quick requests</h2>
            </div>
            <div className="list-card">
              {[paths[0], paths[2], paths[4], paths[6]].map((url) => (
                <button className="list" key={url} onClick={() => play(url)}>
                  <b>GET</b>
                  <code>{url}</code>
                  <ChevronRight />
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <small>{demo ? "Demo workspace" : "Live workspace"}</small>
            <h1>{navigation[tab]}</h1>
            {tab === 4 ? (
              access
            ) : tab === 5 ? (
              access || <AiStudio secret={secret} />
            ) : tab === 1 ? (
              <article>
                <div className="row">
                  <b>GET</b>
                  <select
                    aria-label="Endpoint"
                    value={path}
                    onChange={(e) => {
                      setPath(e.target.value);
                      setOutput("");
                    }}
                  >
                    {paths.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      run(async () =>
                        setOutput(
                          JSON.stringify(
                            {
                              data: demo
                                ? sample[paths.indexOf(path)]
                                : await request(path),
                            },
                            null,
                            2,
                          ),
                        ),
                      )
                    }
                  >
                    <Play />
                    Send
                  </button>
                </div>
                <pre aria-live="polite">
                  {output || "Send a request to see the response."}
                </pre>
              </article>
            ) : tab === 2 ? (
              <article>
                {access || (
                  <>
                    <form
                      className="row"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        const name = String(
                          new FormData(form).get("name"),
                        ).trim();
                        if (name)
                          void run(async () => {
                            const key = demo
                              ? {
                                  id: crypto.randomUUID(),
                                  key: "demo_" + crypto.randomUUID(),
                                }
                              : await request("/v1/auth/keys", "POST", {
                                  name,
                                  scopes: String(
                                    new FormData(form).get("permissions"),
                                  ).split(","),
                                });
                            setFresh(key.key);
                            setKeys([
                              {
                                name,
                                id: key.id,
                                key_prefix: key.key.slice(0, 14),
                              },
                              ...keys,
                            ]);
                            form.reset();
                          });
                      }}
                    >
                      <input
                        aria-label="Key name"
                        name="name"
                        placeholder="Key name"
                        required
                        maxLength={100}
                      />
                      <select aria-label="Key permissions" name="permissions">
                        <option value="profile:write">Profile edits</option>
                        <option value="hub:read">Read Hub</option>
                        <option value="hub:read,hub:write">
                          Read and edit Hub
                        </option>
                        <option value="ai:invoke,system:read">
                          AI &amp; System read
                        </option>
                      </select>
                      <button className="primary" disabled={busy}>
                        Create key
                      </button>
                      {!demo && (
                        <button
                          type="button"
                          onClick={() =>
                            run(async () =>
                              setKeys(await request("/v1/auth/keys")),
                            )
                          }
                        >
                          Load keys
                        </button>
                      )}
                    </form>
                    <p>Choose the minimum permissions you need.</p>
                    {fresh && (
                      <pre>
                        Copy once before leaving this view
                        {String.fromCharCode(10)}
                        {fresh}
                      </pre>
                    )}
                    {!keys.length && <p>No keys loaded.</p>}
                    {keys.map((k) => (
                      <div className="list" key={k.id}>
                        {k.name} · {k.key_prefix}…
                        {k.revoked_at ? (
                          "Revoked"
                        ) : (
                          <button
                            aria-label={"Revoke " + k.name}
                            onClick={() => {
                              if (confirm("Revoke this key?"))
                                void run(async () => {
                                  if (!demo)
                                    await request(
                                      "/v1/auth/keys/" + k.id,
                                      "DELETE",
                                    );
                                  setKeys(keys.filter((x) => x.id !== k.id));
                                  setFresh("");
                                });
                            }}
                          >
                            <Trash2 />
                          </button>
                        )}
                      </div>
                    ))}
                  </>
                )}
              </article>
            ) : (
              <article>
                {items.length === 0
                  ? "No public items loaded."
                  : items.map((item) => (
                      <div className="list" key={item.id}>
                        <Layers />
                        {item.title}
                        <span>
                          {item.domain} · {item.status}
                        </span>
                      </div>
                    ))}
              </article>
            )}
          </>
        )}

        {(demo || (tab === 4 && !access && !panelOpen)) && (
          <div hidden={tab !== 4}>
            <Hub secret={secret} />
          </div>
        )}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-col">
            <h3>Platform</h3>
            <ul>
              <li>
                <button onClick={() => select(0)}>Overview</button>
              </li>
              <li>
                <button onClick={() => select(1)}>API Playground</button>
              </li>
              <li>
                <button onClick={() => select(3)}>Public Catalog</button>
              </li>
              <li>
                <button onClick={() => select(5)}>AI Studio</button>
              </li>
            </ul>
          </div>
          <div className="footer-col">
            <h3>Personal Hub</h3>
            <ul>
              <li>
                <button onClick={() => select(4)}>Bookmarks &amp; Notes</button>
              </li>
              <li>
                <button onClick={() => select(4)}>Habit Heatmaps</button>
              </li>
              <li>
                <button onClick={() => select(4)}>Multi-Currency Expenses</button>
              </li>
              <li>
                <button onClick={() => select(4)}>JSON &amp; CSV Transfer</button>
              </li>
            </ul>
          </div>
          <div className="footer-col">
            <h3>Security &amp; Access</h3>
            <ul>
              <li>
                <button onClick={() => select(2)}>Scoped API Keys</button>
              </li>
              <li>
                <button onClick={() => open("Live status")}>
                  Presence Controls
                </button>
              </li>
              <li>
                <button onClick={() => open("Settings")}>
                  Display &amp; Accessibility
                </button>
              </li>
            </ul>
          </div>
          <div className="footer-col">
            <h3>Architecture</h3>
            <ul>
              <li>FastAPI Core · OpenAPI 3.1</li>
              <li>RFC 9457 Problem Details</li>
              <li>Zero-Card Cloud Ready</li>
              <li>One UI Accessibility · WCAG AA</li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>NEXUS Personal API · Flagship Edition</span>
          <span>
            {demo
              ? "Simulated Demo Mode · No credentials stored"
              : "Live API Mode · Keys stay in tab memory"}
          </span>
        </div>
      </footer>

      <dialog
        onClose={() => setPanelOpen(false)}
        ref={dialog}
        aria-label={panel}
      >
        <h2>
          {panel}
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </h2>
        {panel === "Settings" ? (
          <>
            <label>
              Theme
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option>light</option>
                <option>dark</option>
                <option>contrast</option>
              </select>
            </label>
            <label>
              Glass
              <select value={glass} onChange={(e) => setGlass(e.target.value)}>
                <option>regular</option>
                <option>clear</option>
                <option>tinted</option>
              </select>
            </label>
            <label>
              Interactive 3D
              <input
                type="checkbox"
                checked={art}
                onChange={(e) => setArt(e.target.checked)}
              />
            </label>
            {!demo && (
              <label>
                API key
                <input
                  type="password"
                  autoComplete="off"
                  value={secret}
                  onChange={(e) => {
                    setSecret(e.target.value);
                    setKeys([]);
                    setFresh("");
                  }}
                />
              </label>
            )}
            <p>
              {demo
                ? "Demo changes reset on reload."
                : "Credentials stay in this tab’s memory."}
            </p>
          </>
        ) : panel === "Live status" ? (
          access ||
          states.map((s) => (
            <button
              key={s}
              className="list"
              onClick={() => {
                dialog.current?.close();
                void run(async () => {
                  if (!demo) await request(paths[3], "PUT", { state: s });
                  setState(s);
                });
              }}
            >
              {s}
            </button>
          ))
        ) : (
          navigation.map((n, i) => (
            <button className="list" key={n} onClick={() => select(i)}>
              {n}
            </button>
          ))
        )}
      </dialog>
    </div>
  );
}
