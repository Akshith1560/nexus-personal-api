"use client";
import { useState, useEffect, useRef } from "react";
import { Pencil, Trash2, Plus } from "lucide-react";
import { useNexus } from "../lib/nexus-context";

type Expense = {
  id: string;
  amount_minor: number;
  currency: string;
  category: string;
  merchant: string;
  note: string;
  spent_at: string;
};
type Totals = {
  total_minor: number;
  previous_minor: number;
  delta_minor: number;
  categories: Record<string, number>;
  daily_average_minor: string;
};
type Summary = Record<string, Totals>;
const today = () => new Date().toISOString().slice(0, 10);

function digits(code: string) {
  return (
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: code,
    }).resolvedOptions().maximumFractionDigits ?? 2
  );
}

function money(code: string, value: number) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: code,
    currencyDisplay: "code",
  }).format(value / 10 ** digits(code));
}

export function Expenses({ secret }: { secret: string }) {
  const { apiBase } = useNexus();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [rows, setRows] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<Summary>({});
  const [cursor, more] = useState<string | null>(null);
  const [editing, edit] = useState<Partial<Expense> | null>(null);
  const [code, choose] = useState("USD");
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const loadSeqRef = useRef(0);

  async function task(fn: () => Promise<void>) {
    fail("");
    wait(true);
    try {
      await fn();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Please retry");
    } finally {
      wait(false);
    }
  }

  async function api(suffix: string, method = "GET", data?: object) {
    if (!apiBase) throw Error("Backend API URL is not configured.");
    const res = await fetch(apiBase + "/v1/hub/expenses" + suffix, {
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
    const result = await res.json();
    if (!res.ok) throw Error(result.detail || "Unable to access expenses");
    return result;
  }

  async function load(next?: string) {
    const seq = ++loadSeqRef.current;
    const query =
      "?limit=50&month=" +
      month +
      (next ? "&cursor=" + encodeURIComponent(next) : "");
    if (!next) {
      const [data, sum] = await Promise.all([
        api(query),
        api("/summary?month=" + month),
      ]);
      if (seq !== loadSeqRef.current) return;
      setSummary(sum.data.currencies);
      setRows(data.data);
      more(data.meta.pagination.next_cursor);
      return;
    }
    const data = await api(query);
    if (seq !== loadSeqRef.current) return;
    setRows((old) => [...old, ...data.data]);
    more(data.meta.pagination.next_cursor);
  }

  useEffect(() => {
    if (apiBase && secret) {
      setRows([]);
      setSummary({});
      more(null);
      void task(() => load());
    }
  }, [apiBase, secret, month]);

  const visible = rows.filter((x) => x.spent_at.startsWith(month));

  return (
    <div className="hub">
      <div className="row filters">
        <label>
          Month
          <input
            aria-label="Expense month"
            type="month"
            value={month}
            min="1000-01"
            max="9999-11"
            disabled={busy || !!editing}
            onChange={(e) => {
              if (e.target.value && e.target.validity.valid)
                setMonth(e.target.value);
            }}
          />
        </label>
        <button
          disabled={busy || !!editing}
          className="primary"
          onClick={() => edit({})}
        >
          <Plus />
          New expense
        </button>
      </div>
      {error && (
        <p role="alert">
          {error}{" "}
          <button onClick={() => task(() => load())}>Retry</button>
        </p>
      )}
      {busy && <p role="status">Updating expenses…</p>}
      {editing && (
        <form
          className="editor"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            const [whole, fraction = ""] = String(fields.get("amount")).split(
              ".",
            );
            const places = digits(code);
            const minor = Number(whole + fraction.padEnd(places, "0"));
            if (
              fraction.length > places ||
              !Number.isSafeInteger(minor) ||
              minor < 1 ||
              minor > 2147483647
            ) {
              fail(
                "Enter a positive amount with up to " +
                  places +
                  " decimal places.",
              );
              return;
            }
            const category = String(fields.get("category")).trim();
            if (!category) {
              fail("Enter a category.");
              return;
            }
            const day = String(fields.get("date"));
            const body = {
              amount_minor: minor,
              currency: code,
              category,
              merchant: String(fields.get("merchant")).trim(),
              note: String(fields.get("note")),
              spent_at: editing.spent_at?.startsWith(day)
                ? editing.spent_at
                : day + "T00:00:00Z",
            };
            void task(async () => {
              await api(
                editing.id ? "/" + editing.id : "",
                editing.id ? "PATCH" : "POST",
                body,
              );
              edit(null);
              if (day.slice(0, 7) !== month) setMonth(day.slice(0, 7));
              else await load();
            });
          }}
        >
          <label>
            Currency
            <select value={code} onChange={(e) => choose(e.target.value)}>
              {Intl.supportedValuesOf("currency").map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Amount
            <input
              required
              name="amount"
              inputMode="decimal"
              pattern="[0-9]+([.][0-9]+)?"
              maxLength={16}
              defaultValue={
                editing.amount_minor
                  ? (
                      editing.amount_minor /
                      10 ** digits(editing.currency!)
                    ).toFixed(digits(editing.currency!))
                  : ""
              }
            />
          </label>
          <label>
            Category
            <input
              required
              name="category"
              maxLength={300}
              defaultValue={editing.category}
            />
          </label>
          <label>
            Merchant
            <input
              name="merchant"
              maxLength={300}
              defaultValue={editing.merchant}
            />
          </label>
          <label>
            Date (UTC)
            <input
              required
              name="date"
              type="date"
              min="1000-01-01"
              max="9999-11-30"
              defaultValue={
                editing.spent_at?.slice(0, 10) ??
                (today().startsWith(month) ? today() : month + "-01")
              }
            />
          </label>
          <label>
            Note
            <textarea
              name="note"
              maxLength={4000}
              defaultValue={editing.note}
            />
          </label>
          <div className="row">
            <button className="primary" disabled={busy}>
              Save expense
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
      {Object.entries(summary).map(([currency, t]) => (
        <article
          key={currency}
          role="region"
          aria-label={`Monthly summary for ${currency}`}
          data-currency={currency}
        >
          <h2>Monthly total · {currency}</h2>
          <strong>{money(currency, t.total_minor)}</strong>
          <p>
            Daily average {money(currency, Number(t.daily_average_minor))} ·
            Change from last month {money(currency, t.delta_minor)}
          </p>
          {Object.entries(t.categories).map(([name, value]) => (
            <p key={name}>
              {name} · {money(currency, value)}
            </p>
          ))}
        </article>
      ))}
      {!visible.length && !error && !busy && <p>No expenses for this month.</p>}
      {visible.map((x) => (
        <article key={x.id}>
          <h2>
            {x.merchant || x.category} · {money(x.currency, x.amount_minor)}
          </h2>
          <p>
            {x.spent_at.slice(0, 10)} · {x.category}
          </p>
          <p>{x.note}</p>
          <div className="row">
            <button
              disabled={busy}
              onClick={() => {
                choose(x.currency);
                edit(x);
              }}
            >
              <Pencil />
              Edit expense
            </button>
            <button
              disabled={busy}
              aria-label={"Delete expense " + x.category}
              onClick={() => {
                if (confirm("Delete this expense?"))
                  void task(async () => {
                    await api("/" + x.id, "DELETE");
                    await load();
                    if (editing?.id === x.id) edit(null);
                  });
              }}
            >
              <Trash2 />
            </button>
          </div>
        </article>
      ))}
      {cursor && (
        <button disabled={busy} onClick={() => task(() => load(cursor))}>
          Load more
        </button>
      )}
    </div>
  );
}
