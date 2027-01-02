"use client";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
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
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { base, demo } from "../lib/env";
import { Hub } from "./hub";
import { Bookmark } from "lucide-react";
import { Art } from "./art";

const paths = [
  "/health",
  "/ready",
  "/v1/profile",
  "/v1/profile/status",
  "/v1/catalog",
  "/v1/catalog/stats",
  "/v1/hub/bookmarks",
  "/v1/system/metrics",
  "/v1/ai/tools",
  "/v1/ai/complete",
];
const navigation = ["Overview", "Playground", "API keys", "Catalog", "Hub"];
const icons = [LayoutGrid, Terminal, KeyRound, Layers, Bookmark];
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
    [mode, setMode] = useState("dark"),
    [glass, setGlass] = useState("regular"),
    [art, setArt] = useState(true);
  const [secret, setSecret] = useState(""),
    [keys, setKeys] = useState<Key[]>([]),
    [fresh, setFresh] = useState(""),
    [items, setItems] = useState<Entry[]>(demo ? examples : []);
  const [state, setState] = useState("offline"),
    [health, setHealth] = useState(demo ? "Simulated" : "Connecting"),
    [latency, setLatency] = useState("—");
  const [prompt, setPrompt] = useState("");
  const ai = "/v1/ai/complete";
  useEffect(() => {
    if (!demo) setSecret(sessionStorage.getItem("nexus.key") ?? "");
  }, []);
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
        ...((secret && /^\/v1\/(auth|hub|system|ai)\//.test(url)) ||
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
  ];
  const access =
    !demo && !secret ? (
      <button onClick={() => open("Settings")}>
        Connect API key <ChevronRight />
      </button>
    ) : null;
  return (
    <div className="nexus-shell" data-theme={mode}>
      <header className="nexus-topbar" aria-label="Top navigation">
        <div className="topbar-inner">
          <div className="topbar-left">
            <button
              className="brand-link"
              onClick={() => select(0)}
              aria-label="Nexus home"
            >
              <Box />
              <span className="brand-text">Nexus</span>
            </button>
            <nav className="topbar-nav" aria-label="Main navigation">
              {navigation.map((name, i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={name}
                    aria-current={tab === i ? "page" : undefined}
                    className="nav-pill"
                    onClick={() => select(i)}
                  >
                    <Icon />
                    {name}
                  </button>
                );
              })}
            </nav>
          </div>
          <div className="topbar-actions">
            <button
              className="icon-btn"
              aria-label="Command menu"
              onClick={() => open("Jump to")}
            >
              <Command />
            </button>
            <button
              className="icon-btn"
              aria-label="Settings"
              onClick={() => open("Settings")}
            >
              <SlidersHorizontal />
            </button>
          </div>
        </div>
      </header>
      <main className="nexus-main" id="main">
        {offline && <p role="status">Offline · Showing last loaded data</p>}
        {error && (
          <p role="alert">
            {error} <button onClick={() => fail("")}>Dismiss</button>
          </p>
        )}
        {tab === 0 ? (
          <>
            <section className="hero-stage">
              <div className="hero-copy">
                <small className="hero-eyebrow">
                  <i />
                  {demo ? "Demo workspace" : "Live workspace"}
                  <span> / PERSONAL INFRASTRUCTURE</span>
                </small>
                <h1>Personal API</h1>
                <p>One place for your services, keys and collections.</p>
                <div className="row">
                  <button className="primary" onClick={() => play(paths[0])}>
                    <Terminal /> Open playground
                  </button>
                  <button onClick={() => select(2)}>
                    Manage keys <ArrowUpRight />
                  </button>
                </div>
              </div>
              <div className="hero-visual">
                <Art enabled={art} />
              </div>
            </section>
            <div className="kpi-grid">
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
                <span className="metric-val">{health}</span>
                <p>Response time · {latency}</p>
                <button
                  onClick={() => {
                    setPath("/v1/system/metrics");
                    setOutput("");
                    select(1);
                  }}
                >
                  View metrics
                </button>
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
                <span className="metric-val">{state}</span>
                <p>Public profile presence</p>
              </article>
              <article>
                <h2>
                  <Layers /> Catalog
                  <button aria-label="View catalog" onClick={() => select(3)}>
                    <ArrowUpRight />
                  </button>
                </h2>
                <span className="metric-val">
                  {items.length} {items.length === 1 ? "item" : "items"}
                </span>
                <p>Public collection · first 100</p>
              </article>
            </div>
            <h2 className="section-title">Quick requests</h2>
            {[paths[0], paths[2], paths[4]].map((url) => (
              <button className="list" key={url} onClick={() => play(url)}>
                <b>{path === ai ? "POST" : "GET"}</b>
                <code>{url}</code>
                <ChevronRight />
              </button>
            ))}
          </>
        ) : (
          <>
            <small>{demo ? "Demo workspace" : "Live workspace"}</small>
            <h1>{navigation[tab]}</h1>
            {tab === 4 ? (
              access
            ) : tab === 1 ? (
              <article>
                <div className="row">
                  <b>{path === ai ? "POST" : "GET"}</b>
                  <select
                    disabled={busy}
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
                    disabled={busy || (path === ai && !prompt.trim())}
                    onClick={() =>
                      run(async () =>
                        setOutput(
                          JSON.stringify(
                            {
                              data: demo
                                ? path === ai
                                  ? {
                                      provider: "mock",
                                      output: "Mock response · " + prompt,
                                    }
                                  : (sample[paths.indexOf(path)] ??
                                    (path.endsWith("metrics")
                                      ? { requests: 12, p95_ms: 34 }
                                      : path.endsWith("tools")
                                        ? ["search_bookmarks", "update_status"]
                                        : [{ title: "Nexus docs" }]))
                                : path === ai
                                  ? await request(path, "POST", { prompt })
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
                {path === ai && (
                  <label>
                    Prompt
                    <input
                      placeholder="Ask a question"
                      maxLength={4000}
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                    />
                    <small>
                      {demo
                        ? "Simulated locally"
                        : "Your configured provider will receive this prompt."}
                    </small>
                  </label>
                )}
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
                        <option value="ai:exec">Run prompts</option>
                        <option value="system:read">Read metrics</option>
                        <option value="hub:read">Read Hub</option>
                        <option value="hub:read,hub:write">
                          Read and edit Hub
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
        <div className="footer-grid">
          <div className="footer-col">
            <div className="footer-brand">
              <Box aria-hidden="true" />
              <span className="brand-text">Nexus</span>
            </div>
            <small>PERSONAL API · PRIVATE BY DESIGN</small>
          </div>
          <div className="footer-col">
            <span>
              <i /> {demo ? "DEMO ENVIRONMENT" : "WORKSPACE CONSOLE"}
            </span>
            <span>BUILT FOR YOUR OWN ECOSYSTEM</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} NEXUS</span>
        </div>
      </footer>
      <dialog
        onClose={() => setPanelOpen(false)}
        ref={dialog}
        aria-label={panel}
      >
        <h2>
          {panel}
          <button
            className="dialog-close-btn"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </h2>
        {panel === "Settings" ? (
          <>
            <label>
              Theme
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option>dark</option>
                <option>light</option>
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
                    sessionStorage.removeItem("nexus.key");
                    setOutput("");
                    setPrompt("");
                    setKeys([]);
                    setFresh("");
                  }}
                />
              </label>
            )}
            <p>
              {!demo && secret && (
                <button
                  onClick={() => {
                    sessionStorage.setItem("nexus.key", secret);
                    dialog.current?.close();
                  }}
                >
                  Remember for this tab
                </button>
              )}
              {demo
                ? "Demo changes reset on reload."
                : "Clear the key field to forget the saved key."}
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
