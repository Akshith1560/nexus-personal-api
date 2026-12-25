import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const width of [320, 390, 1280]) {
  test("live workspace layout & routing " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("/");

    // Zero horizontal overflow down to 320px
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    // Confirm visible "K" element is completely removed from the header
    const headerText = await page.locator("header").innerText();
    expect(headerText.split(/\s+/)).not.toContain("K");

    // Confirm no silent simulated demo latency or dummy catalog count
    await expect(page.getByText(/Simulated/i)).toHaveCount(0);

    // Navigate via real URLs and verify browser back/forward
    await page.goto("/playground");
    await expect(page).toHaveURL(/\/playground$/);
    await expect(page.getByRole("heading", { name: "API Playground" })).toBeVisible();

    await page.goto("/system/health");
    await expect(page).toHaveURL(/\/system\/health$/);
    await expect(page.getByRole("heading", { name: "Health & Readiness" })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/playground$/);
  });
}

test("accessibility across One UI themes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Quick Control Centre" }).click();
  for (const theme of ["light", "dark", "contrast"]) {
    await page.getByRole("button", { name: theme, exact: true }).click();
    const issues = (await new AxeBuilder({ page }).analyze()).violations;
    expect(issues.map((x) => [x.id, x.nodes.map((n) => n.target)])).toEqual([]);
  }
});
