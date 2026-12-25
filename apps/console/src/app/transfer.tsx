"use client";
import { useState } from "react";
import { useNexus } from "../lib/nexus-context";

export function Transfer({
  secret,
  onImported,
}: {
  secret: string;
  onImported: () => void;
}) {
  const { apiBase } = useNexus();
  const [busy, wait] = useState(false);
  const [message, report] = useState("");

  async function run(format: "json" | "csv" | "import", file?: File) {
    report("");
    wait(true);
    try {
      if (!apiBase) throw Error("Backend API URL is not configured.");
      const contents = file ? JSON.parse(await file.text()) : null;
      const body = contents?.data ?? contents;
      if (
        file &&
        !confirm(
          "Import all records into this Hub? Conflicts cancel the entire import.",
        )
      )
        return;
      const res = await fetch(
        apiBase + "/v1/hub/" + (file ? "import" : "export?format=" + format),
        {
          method: file ? "POST" : "GET",
          headers: {
            "X-API-Key": secret,
            ...(file ? { "Content-Type": "application/json" } : {}),
          },
          body: file ? JSON.stringify(body) : undefined,
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(30000),
        },
      );
      if (!res.ok) throw Error((await res.json()).detail || "Transfer failed");
      if (file) {
        onImported();
        report("Import complete.");
        return;
      }
      const blob =
        format === "json"
          ? new Blob([JSON.stringify((await res.json()).data, null, 2)], {
              type: "application/json",
            })
          : await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "nexus-hub." + format;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      report("Download started.");
    } catch (e) {
      report(
        e instanceof SyntaxError
          ? "Invalid JSON file."
          : e instanceof Error
            ? e.message
            : "Transfer failed.",
      );
    } finally {
      wait(false);
    }
  }

  return (
    <article>
      <h2>Transfer Hub data</h2>
      <p>
        Exports contain private records, including note history. Keep them in a
        secure location. Only JSON files can be imported.
      </p>
      <div className="row">
        <button disabled={busy} onClick={() => run("json")}>
          Export JSON
        </button>
        <button disabled={busy} onClick={() => run("csv")}>
          Export CSV
        </button>
      </div>
      <label>
        Import JSON
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void run("import", file);
            e.target.value = "";
          }}
        />
      </label>
      <p role="status">{busy ? "Transferring…" : message}</p>
    </article>
  );
}
