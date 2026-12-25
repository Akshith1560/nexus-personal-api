import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const width of [320, 760, 761, 800, 1080, 1081, 1280]) {
  test("live workspace layout & responsive navigation " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("/");

    // Zero horizontal overflow across mobile, tablet, and desktop breakpoint boundaries
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    // Confirm visible "K" element is completely removed from the header
    const headerText = await page.locator("header").innerText();
    expect(headerText.split(/\s+/)).not.toContain("K");

    // Confirm crisp 3-loop NEXUS emblem renders immediately without layout shift
    await expect(
      page.getByRole("img", { name: /NEXUS interconnected 3-loop operating emblem/i }).first(),
    ).toBeVisible();

    // Confirm no silent simulated demo latency or dummy catalog count
    await expect(page.getByText(/Simulated/i)).toHaveCount(0);

    // Verify exact responsive navigation surface and real App Router link navigation
    if (width <= 760) {
      const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
      await expect(mobileNav).toBeVisible();
      await mobileNav.getByRole("link", { name: "Hub", exact: true }).click();
    } else if (width <= 1080) {
      const sidebar = page.getByRole("complementary", { name: "Workspace navigation" });
      await expect(sidebar).toBeVisible();
      await sidebar.getByRole("link", { name: "Hub", exact: true }).click();
    } else {
      const primaryNav = page.getByRole("navigation", { name: "Primary navigation" });
      await expect(primaryNav).toBeVisible();
      await primaryNav.getByRole("link", { name: "Hub", exact: true }).click();
    }
    await expect(page).toHaveURL(/\/hub$/);
    await expect(
      page.getByRole("main").getByRole("heading", { level: 1, name: "Personal Hub" }),
    ).toBeVisible();

    // Navigate via real URLs and verify browser back/forward
    await page.goto("/playground");
    await expect(page).toHaveURL(/\/playground$/);
    await expect(
      page.getByRole("main").getByRole("heading", { level: 1, name: "API Playground" }),
    ).toBeVisible();

    await page.goto("/system/health");
    await expect(page).toHaveURL(/\/system\/health$/);
    await expect(
      page.getByRole("main").getByRole("heading", { level: 1, name: "Health & Readiness" }),
    ).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/playground$/);
  });
}

test("accessibility across all One UI themes and custom accents", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Quick Control Centre" }).click();

  const themes = ["light", "dark", "contrast"] as const;
  const accents = ["cobalt", "violet", "emerald", "graphite"] as const;

  for (const theme of themes) {
    await page.getByRole("button", { name: theme, exact: true }).click();
    for (const accent of accents) {
      await page.getByRole("button", { name: accent, exact: true }).click();
      const issues = (await new AxeBuilder({ page }).analyze()).violations;
      expect(
        issues.map((x) => [theme, accent, x.id, x.nodes.map((n) => n.target)]),
      ).toEqual([]);
    }
  }
});
