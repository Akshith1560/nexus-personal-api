"use client";
import { useEffect, useState } from "react";
import { CalendarCheck, Trash2, Plus } from "lucide-react";
import { base, demo } from "../lib/env";

type Habit = {
  id: string;
  name: string;
  cadence: string;
  target_per_period: number;
  is_archived: boolean;
};
type Day = { date: string; count: number };
type Stats = {
  current_streak: number;
  longest_streak: number;
  period_count: number;
  completion_rate_30d: number;
  heatmap: Day[];
};
const today = () => new Date().toISOString().slice(0, 10);
function sample(target: number, count: number): Stats {
  const complete = Number(count >= target);
  const now = Date.now();
  return {
    current_streak: complete,
    longest_streak: complete,
    period_count: count,
    completion_rate_30d: complete,
    heatmap: Array.from({ length: 90 }, (_, i) => ({
      date: new Date(now - (89 - i) * 86400000).toISOString().slice(0, 10),
      count: i === 89 ? count : 0,
    })),
  };
}
export function Habits({ secret }: { secret: string }) {
  const [list, update] = useState<Habit[]>([]);
  const [active, setActive] = useState("");
  const [stats, store] = useState<Record<string, Stats>>({});
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [creating, show] = useState(false);
  async function run(fn: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Please try again");
    } finally {
      wait(false);
    }
  }
  async function request(suffix: string, method = "GET", data?: object) {
    const response = await fetch(base + "/v1/hub/habits" + suffix, {
      method,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      headers: {
        "X-API-Key": secret,
        ...(data ? { "Content-Type": "application/json" } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    const json = await response.json();
    if (!response.ok) throw Error(json.detail || "Unable to update habits");
    return json;
  }
  async function load(next?: string) {
    const result = await request(
      "?limit=50" + (next ? "&cursor=" + encodeURIComponent(next) : ""),
    );
    update((old) => (next ? [...old, ...result.data] : result.data));
    setCursor(result.meta.pagination.next_cursor);
  }
  useEffect(() => {
    if (!demo) void run(() => load());
  }, []);
  async function inspect(item: Habit) {
    const record = demo
      ? (stats[item.id] ?? sample(item.target_per_period, 0))
      : (await request("/" + item.id + "/stats")).data;
    store((old) => ({ ...old, [item.id]: record }));
    setActive(item.id);
  }
  return (
    <>
      <div className="row filters">
        <button className="primary" disabled={busy} onClick={() => show(true)}>
          <Plus />
          New habit
        </button>
        <p>Days start at midnight UTC. Weeks start on Monday.</p>
      </div>
      {error && (
        <p role="alert">
          {error}{" "}
          {!demo && <button onClick={() => run(() => load())}>Reload</button>}
        </p>
      )}
      {creating && (
        <form
          className="editor"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            const body = {
              name: String(fields.get("name")).trim(),
              cadence: String(fields.get("cadence")),
              target_per_period: Number(fields.get("target")),
            };
            if (!body.name) {
              fail("Enter a habit name.");
              return;
            }
            void run(async () => {
              const item: Habit = demo
                ? { ...body, id: crypto.randomUUID(), is_archived: false }
                : (await request("", "POST", body)).data;
              update((old) => [item, ...old]);
              show(false);
              await inspect(item);
            });
          }}
        >
          <label>
            Habit name
            <input
              required
              name="name"
              maxLength={300}
              placeholder="Practice guitar"
            />
          </label>
          <label>
            Cadence
            <select name="cadence">
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </label>
          <label>
            Target per period
            <input
              type="number"
              required
              name="target"
              defaultValue={1}
              min={1}
              max={1000000}
            />
          </label>
          <div className="row">
            <button className="primary" disabled={busy}>
              Save habit
            </button>
            <button type="button" onClick={() => show(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {busy && <p role="status">Updating habits…</p>}
      {!busy && !list.length && !creating && !error && (
        <p>Create your first habit to start tracking progress.</p>
      )}
      {list.map((item) => {
        const id = item.id,
          record = stats[id],
          unit = item.cadence === "daily" ? "days" : "weeks";
        const daily = record?.heatmap.at(-1)?.count ?? 0;
        return (
          <article key={id}>
            <h2>{item.name}</h2>
            <p>
              {item.cadence} · Target {item.target_per_period}
              {item.is_archived ? " · Archived" : ""}
            </p>
            <div className="row">
              <button
                disabled={busy}
                aria-expanded={active === id}
                onClick={() =>
                  active === id ? setActive("") : run(() => inspect(item))
                }
              >
                <CalendarCheck />
                {active === id ? "Hide progress" : "View progress"}
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const patch = { is_archived: !item.is_archived };
                    if (!demo) await request("/" + id, "PATCH", patch);
                    update((old) =>
                      old.map((x) => (x.id === id ? { ...x, ...patch } : x)),
                    );
                  })
                }
              >
                {item.is_archived ? "Unarchive" : "Archive"}
              </button>
              <button
                aria-label={"Delete " + item.name}
                disabled={busy}
                onClick={() => {
                  if (confirm("Delete this habit?"))
                    void run(async () => {
                      if (!demo) await request("/" + id, "DELETE");
                      update((old) => old.filter((x) => x.id !== id));
                    });
                }}
              >
                <Trash2 />
              </button>
            </div>
            {active === id && record && (
              <>
                <strong>
                  {record.period_count} / {item.target_per_period} this{" "}
                  {unit === "days" ? "day" : "week"}
                </strong>
                <p>
                  Streak in {unit} · Current {record.current_streak} · Best{" "}
                  {record.longest_streak}
                </p>
                <p>
                  30-day completion ·{" "}
                  {Math.round(record.completion_rate_30d * 100)}%
                </p>
                <div className="heat" aria-hidden>
                  {record.heatmap.map((day) => (
                    <span
                      key={day.date}
                      title={day.date + " · " + day.count}
                      data-done={day.count > 0}
                    />
                  ))}
                </div>
                <p>
                  Last 90 days ·{" "}
                  {record.heatmap.filter((x) => x.count > 0).length} active
                </p>
                {!item.is_archived && (
                  <form
                    className="row checkin"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const count = Number(
                        new FormData(e.currentTarget).get("count"),
                      );
                      void run(async () => {
                        if (demo)
                          store((old) => ({
                            ...old,
                            [id]: sample(item.target_per_period, count),
                          }));
                        else {
                          await request("/" + id + "/checkin", "POST", {
                            count,
                            logged_date: today(),
                          });
                          await inspect(item);
                        }
                      });
                    }}
                  >
                    <label>
                      Today’s count
                      <input
                        key={daily}
                        type="number"
                        name="count"
                        min={0}
                        max={1000000}
                        required
                        defaultValue={daily || 1}
                      />
                    </label>
                    <button disabled={busy} className="primary">
                      Save check-in
                    </button>
                  </form>
                )}
              </>
            )}
          </article>
        );
      })}
      {cursor && (
        <button disabled={busy} onClick={() => run(() => load(cursor))}>
          Load more
        </button>
      )}
    </>
  );
}
