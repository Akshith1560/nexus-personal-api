import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
for (const width of [320, 390, 1280]) {
  test("workspace " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("/");
    await expect(page.getByText(/12 ms/)).toBeVisible();
    await page.screenshot({ path: "/tmp/nexus" + width + ".png" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.getByLabel("Edit status").click();
    await page.getByText("coding", { exact: true }).click();
    await page.getByText("Open playground").click();
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.locator("pre")).toContainText("ok");
    await page.getByText("API keys", { exact: true }).click();
    await page.getByLabel("Key name").fill("test");
    await page.getByText("Create key").click();
    await expect(page.locator("pre")).toContainText("demo_");
    await page.keyboard.press("Control+k");
    await page.getByRole("dialog").getByText("Catalog").click();
    await expect(page.getByText("Portal")).toBeVisible();
  });
}
test("Nexus favicon is served", async ({ request }) => {
  const response = await request.get("/favicon.ico");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/icon/);
});
test("accessibility", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/12 ms/)).toBeVisible();
  for (const theme of ["dark", "light", "contrast"])
    for (const glass of ["regular", "clear", "tinted"]) {
      await page.getByRole("button", { name: "Settings" }).click();
      await page.getByLabel("Theme").selectOption(theme);
      await page.getByLabel("Glass").selectOption(glass);
      await page.keyboard.press("Escape");
      const issues = (await new AxeBuilder({ page }).analyze()).violations;
      expect(issues.map((x) => [x.id, x.nodes.map((n) => n.target)])).toEqual(
        [],
      );
    }
});

test("inspect metrics and run a mock completion", async ({ page }) => {
  await page.goto("/");
  await page.getByText("View metrics").click();
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("pre")).toContainText("p95_ms");
  await page.getByLabel("Endpoint").selectOption("/v1/ai/complete");
  await page.getByPlaceholder("Ask a question").fill("Hello");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("pre")).toContainText("Mock response · Hello");
});
