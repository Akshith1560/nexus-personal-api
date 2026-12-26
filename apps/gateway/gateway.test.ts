import { expect, test, vi } from "vitest";
import { gateway } from "./src/app.js";
test("pins the upstream and isolates authenticated reads", async () => {
  const send = vi.fn(
    async () => new Response("ok", { headers: { etag: "abc" } }),
  );
  const app = gateway(undefined, send);
  expect((await app.request("/v1/profile")).headers.get("etag")).toBe("abc");
  expect(
    (
      await app.request("/v1/catalog", { headers: { "x-api-key": "test" } })
    ).headers.get("cache-control"),
  ).toBe("no-store");
  expect(
    (await app.request("/v1/hub", { headers: { authorization: "bad" } }))
      .status,
  ).toBe(401);
  expect(send).toHaveBeenCalledTimes(2);
  expect(() => gateway("http://example.com")).toThrow();
});
test("retries reads only and limits traffic", async () => {
  const send = vi.fn(async () => {
    throw Error();
  });
  const app = gateway(undefined, send, 2);
  expect((await app.request("/health")).status).toBe(502);
  expect(
    (await app.request("/v1/ai/complete", { method: "POST" })).status,
  ).toBe(502);
  expect(send).toHaveBeenCalledTimes(3);
  expect((await app.request("/health")).status).toBe(429);
});
test("preserves SSE and strips spoofed headers", async () => {
  const app = gateway(undefined, async (url, opts) => {
    expect(url).toBe("http://127.0.0.1:8000/v1/ai/stream");
    expect(new Headers(opts?.headers).has("x-forwarded-for")).toBe(false);
    return new Response("event: done\n\n", {
      headers: { "Content-Type": "text/event-stream" },
    });
  });
  const res = await app.request("/v1/ai/stream", {
    method: "POST",
    headers: { "x-forwarded-for": "fake" },
  });
  expect(await res.text()).toContain("event: done");
});
