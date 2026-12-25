import { describe, expect, it } from "vitest";
import openapiSpec from "../../../packages/contracts/openapi.json" with { type: "json" };

import { createGatewayApp } from "../src/app.js";
import { parseGatewayConfig } from "../src/config.js";
import { matchContractRoute } from "../src/contract.js";

const BASE_CONFIG = parseGatewayConfig({
  NEXUS_CORE_ORIGIN: "https://core.nexus.internal",
  ALLOWED_ORIGINS: "https://console.nexus.dev,http://localhost:3000",
  GATEWAY_TIMEOUT_MS: "2000",
  GATEWAY_VERSION: "1.0.0",
});

describe("NEXUS Gateway contract parity", () => {
  it("matches every single path and HTTP method in packages/contracts/openapi.json", () => {
    const spec = openapiSpec as {
      paths: Record<string, Record<string, unknown>>;
    };
    const pathEntries = Object.entries(spec.paths);
    expect(pathEntries.length).toBeGreaterThanOrEqual(40);

    for (const [template, methodsObj] of pathEntries) {
      const concretePath = template.replace(/\{[^/]+\}/g, "sample-id-123");
      for (const method of Object.keys(methodsObj)) {
        const match = matchContractRoute(concretePath, method.toUpperCase());
        expect(
          match.kind,
          `Expected ${method.toUpperCase()} ${template} to match gateway contract`,
        ).toBe("matched");
      }
    }
  });

  it("fails closed with 404 and 405 RFC 9457 Problem Details without calling upstream", async () => {
    let upstreamCalls = 0;
    const app = createGatewayApp({
      config: BASE_CONFIG,
      fetchImpl: async () => {
        upstreamCalls += 1;
        return new Response("unexpected", { status: 200 });
      },
    });

    const missing = await app.request("/v1/unknown/endpoint");
    expect(missing.status).toBe(404);
    expect(missing.headers.get("content-type")).toBe("application/problem+json");
    const missingBody = (await missing.json()) as Record<string, unknown>;
    expect(missingBody["status"]).toBe(404);
    expect(missingBody["instance"]).toBe("/v1/unknown/endpoint");
    expect(typeof missingBody["request_id"]).toBe("string");

    const wrongMethod = await app.request("/v1/system/metrics", {
      method: "DELETE",
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("content-type")).toBe(
      "application/problem+json",
    );
    expect(wrongMethod.headers.get("allow")).toContain("GET");
    expect(upstreamCalls).toBe(0);
  });
});

describe("NEXUS Gateway strict header stripping & security headers", () => {
  it("strips spoofable IP, hop-by-hop, cookie, and internal headers before forwarding", async () => {
    let capturedHeaders: Headers | undefined;
    let capturedUrl = "";

    const app = createGatewayApp({
      config: BASE_CONFIG,
      fetchImpl: async (input, init) => {
        capturedUrl = String(input);
        capturedHeaders = new Headers(init?.headers);
        return new Response(
          JSON.stringify({ data: { items: [] }, meta: { request_id: "req_1" } }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Server": "uvicorn-secret",
              "X-Powered-By": "FastAPI",
              "Set-Cookie": "session=leak",
              "X-RateLimit-Limit": "120",
              "X-RateLimit-Remaining": "119",
              "X-Idempotent-Replay": "true",
              "Cache-Control": "private, no-store",
            },
          },
        );
      },
    });

    const res = await app.request("/v1/catalog?limit=10", {
      method: "GET",
      headers: {
        "X-API-Key": "nxs_live_secret_token",
        "Authorization": "Bearer jwt_token",
        "Idempotency-Key": "idem-123",
        "If-None-Match": 'W/"abc"',
        "X-Request-ID": "trace-42",
        "X-Forwarded-For": "127.0.0.1, 10.0.0.1",
        "X-Real-IP": "127.0.0.1",
        "Forwarded": "for=127.0.0.1",
        "Cookie": "admin=true",
        "Connection": "keep-alive",
        "X-Internal-Bypass": "1",
      },
    });

    expect(res.status).toBe(200);
    expect(capturedUrl).toBe("https://core.nexus.internal/v1/catalog?limit=10");
    expect(capturedHeaders).toBeDefined();

    // Allowed headers preserved
    expect(capturedHeaders?.get("x-api-key")).toBe("nxs_live_secret_token");
    expect(capturedHeaders?.get("authorization")).toBe("Bearer jwt_token");
    expect(capturedHeaders?.get("idempotency-key")).toBe("idem-123");
    expect(capturedHeaders?.get("if-none-match")).toBe('W/"abc"');
    expect(capturedHeaders?.get("x-request-id")).toBe("trace-42");
    expect(capturedHeaders?.get("x-nexus-gateway")).toBe("1");

    // Spoofable / hop-by-hop / cookie headers stripped
    expect(capturedHeaders?.get("x-forwarded-for")).toBeNull();
    expect(capturedHeaders?.get("x-real-ip")).toBeNull();
    expect(capturedHeaders?.get("forwarded")).toBeNull();
    expect(capturedHeaders?.get("cookie")).toBeNull();
    expect(capturedHeaders?.get("connection")).toBeNull();
    expect(capturedHeaders?.get("x-internal-bypass")).toBeNull();

    // Upstream fingerprinting headers stripped; contract & security headers enforced
    expect(res.headers.get("server")).toBeNull();
    expect(res.headers.get("x-powered-by")).toBeNull();
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("x-ratelimit-limit")).toBe("120");
    expect(res.headers.get("x-idempotent-replay")).toBe("true");
    expect(res.headers.get("strict-transport-security")).toBe(
      "max-age=31536000",
    );
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });

  it("sanitizes invalid X-Request-ID headers and forwards JSON mutation bodies", async () => {
    let capturedBody = "";
    let capturedReqId = "";

    const app = createGatewayApp({
      config: BASE_CONFIG,
      fetchImpl: async (_input, init) => {
        const headers = new Headers(init?.headers);
        capturedReqId = headers.get("x-request-id") ?? "";
        capturedBody = init?.body
          ? new TextDecoder().decode(init.body as ArrayBuffer)
          : "";
        return new Response(JSON.stringify({ data: { id: "bm_1" } }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      },
    });

    const payload = JSON.stringify({
      title: "NEXUS Spec",
      url: "https://example.org/",
    });
    const res = await app.request("/v1/hub/bookmarks", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": "nxs_live_key",
        "X-Request-ID": "bad id with spaces & <script>",
      },
      body: payload,
    });

    expect(res.status).toBe(201);
    expect(capturedBody).toBe(payload);
    expect(capturedReqId).toMatch(/^[A-Za-z0-9._-]{8,64}$/);
    expect(capturedReqId).not.toContain(" ");
    expect(res.headers.get("x-request-id")).toBe(capturedReqId);
  });

  it("passes through upstream 401 and 403 auth responses with security headers intact", async () => {
    const app = createGatewayApp({
      config: BASE_CONFIG,
      fetchImpl: async (input) => {
        const url = String(input);
        const status = url.includes("bookmarks") ? 401 : 403;
        return new Response(
          JSON.stringify({
            type: "about:blank",
            title: status === 401 ? "Unauthorized" : "Forbidden",
            status,
          }),
          {
            status,
            headers: {
              "Content-Type": "application/problem+json",
              Server: "uvicorn",
            },
          },
        );
      },
    });

    const unauth = await app.request("/v1/hub/bookmarks");
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get("server")).toBeNull();
    expect(unauth.headers.get("x-content-type-options")).toBe("nosniff");

    const forbidden = await app.request("/v1/hub/notes");
    expect(forbidden.status).toBe(403);
    expect(forbidden.headers.get("x-frame-options")).toBe("DENY");
  });

  it("streams SSE responses on POST /v1/ai/stream without altering content-type", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode("event: token\ndata: hello\n\n"));
        controller.enqueue(encoder.encode("event: done\ndata: ok\n\n"));
        controller.close();
      },
    });
    const app = createGatewayApp({
      config: BASE_CONFIG,
      fetchImpl: async () =>
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        }),
    });

    const res = await app.request("/v1/ai/stream", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": "k",
      },
      body: JSON.stringify({ prompt: "hi" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    const text = await res.text();
    expect(text).toContain("event: token");
    expect(text).toContain("event: done");
  });

  it("returns 502 Bad Gateway and 504 Gateway Timeout as RFC 9457 Problem Details", async () => {
    const unreachableApp = createGatewayApp({
      config: BASE_CONFIG,
      fetchImpl: async () => {
        throw new Error("ECONNREFUSED");
      },
    });
    const badGw = await unreachableApp.request("/health");
    expect(badGw.status).toBe(502);
    expect(badGw.headers.get("content-type")).toBe("application/problem+json");

    const timeoutApp = createGatewayApp({
      config: BASE_CONFIG,
      fetchImpl: async () => {
        const err = new Error("Aborted");
        err.name = "AbortError";
        throw err;
      },
    });
    const timedOut = await timeoutApp.request("/health");
    expect(timedOut.status).toBe(504);
    expect(timedOut.headers.get("content-type")).toBe("application/problem+json");
  });

  it("enforces explicit CORS allowlist, handles preflight OPTIONS, and exposes /gateway/health envelope", async () => {
    const app = createGatewayApp({ config: BASE_CONFIG });

    const health = await app.request("/gateway/health", {
      headers: { Origin: "https://console.nexus.dev" },
    });
    expect(health.status).toBe(200);
    expect(health.headers.get("access-control-allow-origin")).toBe(
      "https://console.nexus.dev",
    );
    const body = (await health.json()) as {
      data: { status: string; service: string };
      meta: { request_id: string; version: string };
    };
    expect(body.data.status).toBe("ok");
    expect(body.data.service).toBe("nexus-gateway");
    expect(body.meta.version).toBe("1.0.0");

    const preflight = await app.request("/v1/hub/bookmarks", {
      method: "OPTIONS",
      headers: {
        Origin: "https://console.nexus.dev",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "X-API-Key, Content-Type",
      },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe(
      "https://console.nexus.dev",
    );
    expect(preflight.headers.get("access-control-allow-methods")).toContain("POST");

    const untrusted = await app.request("/gateway/health", {
      headers: { Origin: "https://evil.example.com" },
    });
    expect(untrusted.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("rejects malformed NEXUS_CORE_ORIGIN in config validation", () => {
    expect(() =>
      parseGatewayConfig({
        NEXUS_CORE_ORIGIN: "not-a-valid-url",
      }),
    ).toThrow();
  });
});
