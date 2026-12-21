import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const width of [320, 800, 1280]) {
  test("Hub lifecycle " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("/");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button("Hub").click();
    await button("New bookmark").click();
    await page.getByLabel("Title", { exact: true }).fill("Reading list");
    await page.getByLabel("URL", { exact: true }).fill("https://example.org/");
    await page.getByLabel("Tags", { exact: true }).fill("design, web");
    await button("Save bookmark").click();
    await button("Favorite").click();
    await expect(button("Favorite")).toHaveAttribute("aria-pressed", "true");
    await button("Mark read").click();
    await button("Delete Reading list").click();
    await page.getByLabel("Filter entries").selectOption("Trash");
    await button("Restore").click();
    await expect(button("Mark unread")).toBeVisible();
    await button("Notes").click();
    await button("New note").click();
    await page.getByLabel("Title", { exact: true }).fill("Project notes");
    await page.getByLabel("Markdown").fill("Draft A");
    await button("Save note").click();
    await button("Edit").click();
    await page.getByLabel("Markdown").fill("Draft B");
    await button("Save note").click();
    await button("History").click();
    await expect(page.locator("pre")).toContainText("Draft A");
    await expect(page.getByText("Draft B")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    if (width === 1280) {
      const issues = (await new AxeBuilder({ page }).analyze()).violations;
      expect(issues.map((x) => [x.id, x.nodes.map((n) => n.target)])).toEqual(
        [],
      );
    }
  });
}

test("Habit progress and archive", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 860 });
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Hub");
  await click("Habits");
  await click("New habit");
  await page.getByLabel("Habit name").fill("Practice guitar");
  await page.getByLabel("Cadence").selectOption("weekly");
  await page.getByLabel("Target per period").fill("3");
  await click("Save habit");
  await page.getByLabel("Today’s count").fill("3");
  await click("Save check-in");
  await expect(page.getByText("3 / 3 this week")).toBeVisible();
  await expect(page.locator(".heat span")).toHaveCount(90);
  await click("Archive");
  await expect(page.getByLabel("Today’s count")).not.toBeVisible();
  await click("Unarchive");
  await expect(page.getByLabel("Today’s count")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("Expenses keep currencies separate", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 860 });
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Hub");
  await click("Expenses");
  for (const [code, amount] of [
    ["USD", "12.05"],
    ["JPY", "500"],
  ]) {
    await click("New expense");
    await page.getByLabel("Currency").selectOption(code);
    await page.getByLabel("Amount").fill(amount);
    await page.getByLabel("Category").fill("Travel");
    await click("Save expense");
  }
  await expect(
    page.locator(".hub strong").filter({ hasText: "USD" }),
  ).toHaveText(/USD\s+12.05/);
  await expect(
    page.locator(".hub strong").filter({ hasText: "JPY" }),
  ).toHaveText(/JPY\s+500/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
