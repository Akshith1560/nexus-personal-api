import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const LIVE_API_URL = process.env.NEXUS_E2E_API_URL ?? "";
const LIVE_API_KEY =
  process.env.NEXUS_E2E_API_KEY ??
  "nx_e2e_synthetic_key_phase8_0123456789abcdef";

/**
 * Attaches an isolated stateful HTTP contract responder ONLY when tests are run
 * standalone without NEXUS_E2E_API_URL. In CI and run-live-e2e.sh, NEXUS_E2E_API_URL
 * points directly to a real FastAPI + SQLite process and this stub is bypassed.
 */
async function attachFallbackApiStub(page: Page, baseUrl: string) {
  type Bookmark = {
    id: string;
    title: string;
    url: string;
    description: string;
    tags: string[];
    is_read: boolean;
    is_favorite: boolean;
    deleted_at: string | null;
  };
  type Note = {
    id: string;
    title: string;
    content_md: string;
    tags: string[];
    version: number;
    is_pinned: boolean;
  };
  type Habit = {
    id: string;
    name: string;
    cadence: string;
    target_per_period: number;
    is_archived: boolean;
  };
  type Expense = {
    id: string;
    amount_minor: number;
    currency: string;
    category: string;
    merchant: string;
    note: string;
    spent_at: string;
  };

  const bookmarks: Bookmark[] = [];
  const notes: Note[] = [];
  const revisions: Record<string, { version: number; content_md: string }[]> = {};
  const habits: Habit[] = [];
  const habitCounts: Record<string, number> = {};
  const expenses: Expense[] = [];
  let seq = 1;
  const nextId = () => `syn-${seq++}`;

  await page.route(`${baseUrl}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    const json = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify(body),
      });

    if (method === "OPTIONS") {
      return route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
          "access-control-allow-headers": "content-type,x-api-key",
        },
      });
    }

    if (path === "/health") return json({ status: "ok" });
    if (path === "/ready") return json({ status: "ok" });
    if (path === "/v1/profile/status")
      return json({ data: { state: "online", updated_at: new Date().toISOString() } });
    if (path === "/v1/catalog/stats") return json({ data: { total: 0 } });
    if (path === "/v1/system/metrics")
      return json({
        data: {
          version: "0.3.0",
          storage_mode: "sqlite",
          cache_mode: "memory",
          ai_provider: "mock",
          ai_configured: false,
          counts: {
            bookmarks: bookmarks.filter((b) => !b.deleted_at).length,
            notes: notes.length,
            habits: habits.length,
            expenses: expenses.length,
            catalog_items: 0,
            prompt_templates: 0,
            ai_runs: 0,
            audit_logs: 0,
          },
        },
      });

    // Bookmarks
    if (path === "/v1/hub/bookmarks" && method === "GET") {
      const includeDeleted = url.searchParams.get("include_deleted") === "true";
      const rows = includeDeleted
        ? bookmarks
        : bookmarks.filter((b) => !b.deleted_at);
      return json({ data: rows, meta: { pagination: { next_cursor: null } } });
    }
    if (path === "/v1/hub/bookmarks" && method === "POST") {
      const b = req.postDataJSON();
      const created: Bookmark = {
        id: nextId(),
        title: b.title,
        url: b.url,
        description: b.description ?? "",
        tags: b.tags ?? [],
        is_read: false,
        is_favorite: false,
        deleted_at: null,
      };
      bookmarks.unshift(created);
      return json({ data: created }, 201);
    }
    const bmMatch = path.match(/^\/v1\/hub\/bookmarks\/([^/]+)(\/restore)?$/);
    if (bmMatch) {
      const id = bmMatch[1];
      const restore = Boolean(bmMatch[2]);
      const item = bookmarks.find((b) => b.id === id);
      if (!item) return json({ detail: "Not found" }, 404);
      if (restore && method === "POST") {
        item.deleted_at = null;
        return json({ data: item });
      }
      if (method === "PATCH") {
        Object.assign(item, req.postDataJSON());
        return json({ data: item });
      }
      if (method === "DELETE") {
        item.deleted_at = new Date().toISOString();
        return json({ data: { deleted: true } });
      }
    }

    // Notes
    if (path === "/v1/hub/notes" && method === "GET") {
      return json({ data: notes, meta: { pagination: { next_cursor: null } } });
    }
    if (path === "/v1/hub/notes" && method === "POST") {
      const b = req.postDataJSON();
      const created: Note = {
        id: nextId(),
        title: b.title,
        content_md: b.content_md ?? "",
        tags: b.tags ?? [],
        version: 1,
        is_pinned: false,
      };
      notes.unshift(created);
      revisions[created.id] = [];
      return json({ data: created }, 201);
    }
    const noteMatch = path.match(/^\/v1\/hub\/notes\/([^/]+)(\/revisions)?$/);
    if (noteMatch) {
      const id = noteMatch[1];
      const isRev = Boolean(noteMatch[2]);
      const item = notes.find((n) => n.id === id);
      if (!item) return json({ detail: "Not found" }, 404);
      if (isRev) return json({ data: revisions[id] ?? [] });
      if (method === "GET") return json({ data: item });
      if (method === "PATCH") {
        revisions[id] = [
          { version: item.version, content_md: item.content_md },
          ...(revisions[id] ?? []),
        ];
        const patch = req.postDataJSON();
        item.title = patch.title ?? item.title;
        item.content_md = patch.content_md ?? item.content_md;
        item.version += 1;
        return json({ data: item });
      }
      if (method === "DELETE") {
        const idx = notes.findIndex((n) => n.id === id);
        if (idx >= 0) notes.splice(idx, 1);
        return json({ data: { deleted: true } });
      }
    }

    // Habits
    if (path === "/v1/hub/habits" && method === "GET") {
      return json({ data: habits, meta: { pagination: { next_cursor: null } } });
    }
    if (path === "/v1/hub/habits" && method === "POST") {
      const b = req.postDataJSON();
      const created: Habit = {
        id: nextId(),
        name: b.name,
        cadence: b.cadence,
        target_per_period: b.target_per_period,
        is_archived: false,
      };
      habits.unshift(created);
      habitCounts[created.id] = 0;
      return json({ data: created }, 201);
    }
    const habitMatch = path.match(/^\/v1\/hub\/habits\/([^/]+)(\/stats|\/checkin)?$/);
    if (habitMatch) {
      const id = habitMatch[1];
      const sub = habitMatch[2] ?? "";
      const item = habits.find((h) => h.id === id);
      if (!item) return json({ detail: "Not found" }, 404);
      if (sub === "/stats") {
        const count = habitCounts[id] ?? 0;
        const done = Number(count >= item.target_per_period);
        const now = Date.now();
        return json({
          data: {
            current_streak: done,
            longest_streak: done,
            period_count: count,
            completion_rate_30d: done,
            heatmap: Array.from({ length: 90 }, (_, i) => ({
              date: new Date(now - (89 - i) * 86400000).toISOString().slice(0, 10),
              count: i === 89 ? count : 0,
            })),
          },
        });
      }
      if (sub === "/checkin" && method === "POST") {
        habitCounts[id] = Number(req.postDataJSON().count ?? 0);
        return json({ data: { ok: true } }, 201);
      }
      if (method === "PATCH") {
        Object.assign(item, req.postDataJSON());
        return json({ data: item });
      }
      if (method === "DELETE") {
        const idx = habits.findIndex((h) => h.id === id);
        if (idx >= 0) habits.splice(idx, 1);
        return json({ data: { deleted: true } });
      }
    }

    // Expenses
    if (path === "/v1/hub/expenses" && method === "GET") {
      const month = url.searchParams.get("month") ?? "";
      const rows = month
        ? expenses.filter((e) => e.spent_at.startsWith(month))
        : expenses;
      return json({ data: rows, meta: { pagination: { next_cursor: null } } });
    }
    if (path === "/v1/hub/expenses/summary" && method === "GET") {
      const month = url.searchParams.get("month") ?? "";
      const currencies: Record<
        string,
        {
          total_minor: number;
          previous_minor: number;
          delta_minor: number;
          categories: Record<string, number>;
          daily_average_minor: string;
        }
      > = {};
      for (const e of expenses) {
        if (month && !e.spent_at.startsWith(month)) continue;
        const t = (currencies[e.currency] ??= {
          total_minor: 0,
          previous_minor: 0,
          delta_minor: 0,
          categories: {},
          daily_average_minor: "0.00",
        });
        t.total_minor += e.amount_minor;
        t.delta_minor = t.total_minor;
        t.categories[e.category] = (t.categories[e.category] ?? 0) + e.amount_minor;
        t.daily_average_minor = (t.total_minor / 30).toFixed(2);
      }
      return json({ data: { month, currencies } });
    }
    if (path === "/v1/hub/expenses" && method === "POST") {
      const b = req.postDataJSON();
      const created: Expense = { id: nextId(), ...b };
      expenses.unshift(created);
      return json({ data: created }, 201);
    }

    // Transfer
    if (path === "/v1/hub/export") {
      const fmt = url.searchParams.get("format");
      if (fmt === "csv") {
        return route.fulfill({
          status: 200,
          contentType: "text/csv",
          headers: { "access-control-allow-origin": "*" },
          body: "type,id,title\n",
        });
      }
      return json({
        data: {
          version: 1,
          bookmarks,
          notes,
          habits,
          expenses,
        },
      });
    }
    if (path === "/v1/hub/import" && method === "POST") {
      return json({ data: { imported: true } });
    }

    return json({ detail: `Unhandled path: ${path}` }, 404);
  });
}

async function connectBackendOnly(page: Page) {
  const apiUrl = LIVE_API_URL || "http://127.0.0.1:8010";
  if (!LIVE_API_URL) {
    await attachFallbackApiStub(page, apiUrl);
  }
  await page.goto("/settings/connectivity");
  await page.getByLabel(/NEXUS FastAPI Base URL/i).fill(apiUrl);
  await page.getByRole("button", { name: "Save & Connect" }).click();
  await expect(page.getByText("connected", { exact: true }).first()).toBeVisible({
    timeout: 10000,
  });
}

async function connectAndUnlock(page: Page) {
  await connectBackendOnly(page);
  await page.getByLabel("X-API-Key").fill(LIVE_API_KEY);
  await page.getByRole("button", { name: "Apply Key to Tab Session" }).click();
  await expect(page.getByRole("button", { name: "Clear Key" })).toBeVisible();
}

async function navigateToHub(page: Page, width: number) {
  if (width <= 760) {
    await page
      .getByRole("navigation", { name: "Mobile navigation" })
      .getByRole("link", { name: "Hub", exact: true })
      .click();
  } else if (width <= 1080) {
    await page
      .getByRole("complementary", { name: "Workspace navigation" })
      .getByRole("link", { name: "Hub", exact: true })
      .click();
  } else {
    await page
      .getByRole("navigation", { name: "Primary navigation" })
      .getByRole("link", { name: "Hub", exact: true })
      .click();
  }
  await expect(page).toHaveURL(/\/hub$/);
  await expect(
    page.getByRole("main").getByRole("heading", { level: 1, name: "Personal Hub" }),
  ).toBeVisible();
}

for (const width of [320, 800, 1280]) {
  test(`Hub bookmarks, trash restore, and notes revisions (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 860 });
    await connectAndUnlock(page);
    await navigateToHub(page, width);

    const uniqueTitle = `Reading list ${width}-${Date.now()}`;
    const noteTitle = `Project notes ${width}-${Date.now()}`;

    // 1. Bookmarks workflow via App Router link
    await page.getByRole("link", { name: /Open Bookmarks/i }).click();
    await expect(page).toHaveURL(/\/hub\/bookmarks$/);
    await page.getByLabel("Title", { exact: true }).fill(uniqueTitle);
    await page.getByLabel("URL", { exact: true }).fill("https://example.org/");
    await page.getByLabel(/Tags/i).fill("design, web");
    await page.getByRole("button", { name: "Save Bookmark" }).click();

    const row = page.locator(".grouped-row", { hasText: uniqueTitle });
    await expect(row).toBeVisible();

    await row.getByRole("button", { name: /^Star$/ }).click();
    await expect(row.getByRole("button", { name: /^Starred$/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await row.getByRole("button", { name: /^Unread$/ }).click();
    await expect(row.getByRole("button", { name: /^Read$/ })).toBeVisible();

    await row.getByRole("button", { name: `Delete ${uniqueTitle}` }).click();
    await expect(row).toHaveCount(0);

    // 2. Trash & Restore workflow via breadcrumb -> Hub -> Trash
    await page
      .getByRole("navigation", { name: "Breadcrumb" })
      .getByRole("link", { name: "Personal Hub" })
      .click();
    await expect(page).toHaveURL(/\/hub$/);
    await page.getByRole("link", { name: /Open Trash/i }).click();
    await expect(page).toHaveURL(/\/hub\/trash$/);

    const trashRow = page.locator(".grouped-row", { hasText: uniqueTitle });
    await expect(trashRow).toBeVisible();
    await trashRow.getByRole("button", { name: "Restore" }).click();
    await expect(trashRow).toHaveCount(0);

    await page
      .getByRole("navigation", { name: "Breadcrumb" })
      .getByRole("link", { name: "Personal Hub" })
      .click();
    await page.getByRole("link", { name: /Open Bookmarks/i }).click();
    await expect(
      page
        .locator(".grouped-row", { hasText: uniqueTitle })
        .getByRole("button", { name: /^Read$/ }),
    ).toBeVisible();

    // 3. Notes & immutable revisions workflow
    await page
      .getByRole("navigation", { name: "Breadcrumb" })
      .getByRole("link", { name: "Personal Hub" })
      .click();
    await page.getByRole("link", { name: /Open Notes/i }).click();
    await expect(page).toHaveURL(/\/hub\/notes$/);

    await page.getByLabel("Title", { exact: true }).fill(noteTitle);
    await page.getByLabel("Markdown Content", { exact: true }).fill("Draft A");
    await page.getByRole("button", { name: "Save Note" }).click();

    await page.getByRole("link", { name: new RegExp(noteTitle) }).click();
    await expect(page).toHaveURL(/\/hub\/notes\/.+/);
    const editor = page.getByLabel("Markdown Content", { exact: true });
    await expect(editor).toBeVisible({ timeout: 10000 });

    await editor.fill("Draft B");
    await page.getByRole("button", { name: "Save Revision" }).click();
    await expect(page.locator("pre").first()).toContainText("Draft A");
    await expect(editor).toHaveValue("Draft B");
    await page.getByRole("button", { name: "Restore to editor" }).first().click();
    await expect(editor).toHaveValue("Draft A");
    await expect(page.getByText("Unsaved changes")).toBeVisible();

    // Zero horizontal overflow
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    if (width === 1280) {
      const issues = (await new AxeBuilder({ page }).analyze()).violations;
      expect(issues.map((x) => [x.id, x.nodes.map((n) => n.target)])).toEqual([]);
    }
  });
}

test("Habit progress, 90-day heatmap, and archiving (320px)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 860 });
  await connectAndUnlock(page);
  await navigateToHub(page, 320);

  await page.getByRole("link", { name: /Open Habits/i }).click();
  await expect(page).toHaveURL(/\/hub\/habits$/);

  const habitName = `Practice guitar ${Date.now()}`;
  await page.getByRole("button", { name: "New habit", exact: true }).click();
  await page.getByLabel("Habit name").fill(habitName);
  await page.getByLabel("Cadence").selectOption("weekly");
  await page.getByLabel("Target per period").fill("3");
  await page.getByRole("button", { name: "Save habit", exact: true }).click();

  const card = page.locator("article", { hasText: habitName });
  await expect(card).toBeVisible();
  await card.getByLabel("Today’s count").fill("3");
  await card.getByRole("button", { name: "Save check-in", exact: true }).click();
  await expect(card.getByText("3 / 3 this week")).toBeVisible();
  await expect(card.locator(".heat span")).toHaveCount(90);

  await card.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(card.getByLabel("Today’s count")).not.toBeVisible();
  await card.getByRole("button", { name: "Unarchive", exact: true }).click();
  await expect(card.getByLabel("Today’s count")).toBeVisible();

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("Expenses keep currencies strictly separate (320px)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 860 });
  await connectAndUnlock(page);
  await navigateToHub(page, 320);

  await page.getByRole("link", { name: /Open Expenses/i }).click();
  await expect(page).toHaveURL(/\/hub\/expenses$/);

  for (const [code, amount] of [
    ["USD", "12.05"],
    ["JPY", "500"],
  ]) {
    await page.getByRole("button", { name: "New expense", exact: true }).click();
    await page.getByLabel("Currency").selectOption(code);
    await page.getByLabel("Amount").fill(amount);
    await page.getByLabel("Category").fill("Travel");
    await page.getByRole("button", { name: "Save expense", exact: true }).click();
  }

  const usdSummary = page.getByRole("region", { name: "Monthly summary for USD" });
  const jpySummary = page.getByRole("region", { name: "Monthly summary for JPY" });
  await expect(usdSummary.locator("strong")).toHaveText(/USD\s+[\d,]+\.\d{2}/);
  await expect(jpySummary.locator("strong")).toHaveText(/JPY\s+[\d,]+/);

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("Transfer exports JSON and CSV cleanly (1280px)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await connectAndUnlock(page);
  await navigateToHub(page, 1280);

  await page.getByRole("link", { name: /Open Transfer/i }).click();
  await expect(page).toHaveURL(/\/hub\/transfer$/);

  await page.getByRole("button", { name: "Export JSON", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Download started.");

  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Download started.");
});

test("AuthGate blocks unauthenticated Hub access and data persists after reload (1280px)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await connectBackendOnly(page);
  await navigateToHub(page, 1280);

  // Without a tab-memory key, AuthGate must block /hub immediately.
  await expect(
    page.getByRole("main").getByRole("heading", { level: 2, name: /Authorization required/i }),
  ).toBeVisible();
  await expect(page.getByText(/never written to/i)).toBeVisible();

  // Unlock inline via AuthGate on /hub, then open Bookmarks via App Router link.
  await page.getByLabel("Scoped API key").fill(LIVE_API_KEY);
  await page.getByRole("button", { name: "Unlock workspace" }).click();

  await page.getByRole("link", { name: /Open Bookmarks/i }).click();
  await expect(page).toHaveURL(/\/hub\/bookmarks$/);

  const persistedTitle = `Persisted bookmark ${Date.now()}`;
  await page.getByLabel("Title", { exact: true }).fill(persistedTitle);
  await page.getByLabel("URL", { exact: true }).fill("https://example.org/persisted");
  await page.getByRole("button", { name: "Save Bookmark" }).click();
  await expect(page.locator(".grouped-row", { hasText: persistedTitle })).toBeVisible();

  const storedValues = await page.evaluate(() => JSON.stringify(localStorage));
  expect(storedValues).not.toContain(LIVE_API_KEY);

  // Reloading drops the in-memory key (AuthGate returns after apiBase hydrates), and re-unlocking loads the persisted row.
  await page.reload();
  await expect(
    page.getByRole("main").getByRole("heading", { level: 2, name: /Authorization required/i }),
  ).toBeVisible({ timeout: 10000 });
  await page.getByLabel("Scoped API key").fill(LIVE_API_KEY);
  await page.getByRole("button", { name: "Unlock workspace" }).click();
  await expect(page.locator(".grouped-row", { hasText: persistedTitle })).toBeVisible();
});
