import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";

const forwarding = [
  "authorization",
  "x-api-key",
  "x-cron-secret",
  "x-webhook-secret",
  "x-hub-signature-256",
  "content-type",
  "origin",
  "access-control-request-method",
  "access-control-request-headers",
  "accept",
  "if-none-match",
  "idempotency-key",
];
const credentials = z
  .object({
    authorization: z
      .string()
      .regex(/^Bearer [\w.-]+$/i)
      .max(4096)
      .optional(),
    key: z
      .string()
      .regex(/^[!-~]+$/)
      .max(512)
      .optional(),
  })
  .refine((v) => !(v.authorization && v.key));
export function gateway(
  origin = "http://127.0.0.1:8000",
  send: typeof fetch = fetch,
  limit = 120,
) {
  const core = new URL(z.url().parse(origin));
  if (
    core.username ||
    core.password ||
    core.pathname !== "/" ||
    core.search ||
    core.hash ||
    !(
      core.protocol === "https:" ||
      (core.protocol === "http:" &&
        ["localhost", "127.0.0.1", "core"].includes(core.hostname))
    )
  )
    throw Error("Invalid CORE_API_URL");
  const buckets = new Map<string, { until: number; count: number }>();
  const app = new Hono<{ Bindings: { ip?: string | null } }>();
  app.use(bodyLimit({ maxSize: 2 * 1024 * 1024 }));
  app.all("*", async (c) => {
    const raw = c.req.raw;
    const id =
      z
        .string()
        .regex(/^[\w.-]{1,64}$/)
        .safeParse(raw.headers.get("x-request-id")).data ?? crypto.randomUUID();
    const fail = (status: number, title: string) =>
      Response.json(
        { type: "about:blank", title, status, request_id: id },
        {
          status,
          headers: {
            "content-type": "application/problem+json",
            "x-request-id": id,
            "cache-control": "no-store",
            "x-content-type-options": "nosniff",
          },
        },
      );
    const ip = c.env?.ip ?? "local";
    const now = Date.now();
    let bucket = buckets.get(ip);
    if (!bucket || bucket.until <= now) {
      if (buckets.size >= 10000) {
        for (const [key, value] of buckets)
          if (value.until <= now) buckets.delete(key);
        if (buckets.size >= 10000) return fail(429, "Too many clients");
      }
      bucket = { until: now + 60000, count: 0 };
      buckets.set(ip, bucket);
    }
    if (++bucket.count > limit) return fail(429, "Rate limit exceeded");
    const auth = {
      authorization: c.req.header("authorization"),
      key: c.req.header("x-api-key"),
    };
    if (!credentials.safeParse(auth).success)
      return fail(401, "Invalid credentials");
    const url = new URL(raw.url);
    const read = raw.method === "GET" || raw.method === "HEAD";
    const publicRead =
      read &&
      !auth.key &&
      !auth.authorization &&
      /^\/v1\/(profile|catalog)(\/|$)/.test(url.pathname);
    const headers = new Headers({ "x-request-id": id });
    for (const field of forwarding) {
      const value = raw.headers.get(field);
      if (value !== null) headers.set(field, value);
    }
    // Core verifies key hashes, revocation, JWTs and scopes on every call.
    const body = read ? undefined : await raw.arrayBuffer();
    for (let attempt = 0; attempt < (read ? 2 : 1); attempt++) {
      try {
        const res = await send(core.origin + url.pathname + url.search, {
          method: raw.method,
          headers,
          body,
          redirect: "manual",
          signal: AbortSignal.any([
            raw.signal,
            AbortSignal.timeout(read ? 12000 : 75000),
          ]),
        });
        if (res.status >= 300 && res.status < 400 && res.status !== 304)
          return fail(502, "Unexpected redirect");
        const out = new Headers(res.headers);
        for (const field of [
          "connection",
          "transfer-encoding",
          "content-length",
          "content-encoding",
          "set-cookie",
          "keep-alive",
        ])
          out.delete(field);
        out.set("x-request-id", id);
        out.set("x-content-type-options", "nosniff");
        if (!publicRead || !res.ok) out.set("cache-control", "no-store");
        else out.set("cache-control", "private, no-cache");
        return new Response(res.body, { status: res.status, headers: out });
      } catch {
        if (raw.signal.aborted) break;
      }
    }
    return fail(502, "Core unavailable");
  });
  return app;
}
