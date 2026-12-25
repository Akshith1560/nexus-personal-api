import { Hono } from "hono";
import { cors } from "hono/cors";

import { type GatewayConfig, parseGatewayConfig } from "./config.js";
import {
  envelope,
  matchContractRoute,
  problemDetails,
} from "./contract.js";
import {
  SECURITY_RESPONSE_HEADERS,
  buildClientHeaders,
  buildUpstreamHeaders,
  resolveRequestId,
} from "./headers.js";

export type FetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

export interface GatewayOptions {
  config?: GatewayConfig;
  fetchImpl?: FetchLike;
}

type Bindings = {
  NEXUS_CORE_ORIGIN?: string;
  ALLOWED_ORIGINS?: string;
  GATEWAY_TIMEOUT_MS?: string;
  GATEWAY_VERSION?: string;
};

function applySecurityHeaders(headers: Headers, requestId: string): void {
  headers.set("X-Request-ID", requestId);
  for (const [k, v] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    headers.set(k, v);
  }
}

export function createGatewayApp(options: GatewayOptions = {}): Hono<{
  Bindings: Bindings;
}> {
  const app = new Hono<{ Bindings: Bindings }>();
  const fetchFn: FetchLike = options.fetchImpl ?? ((input, init) => fetch(input, init));

  const getConfig = (env: Bindings | undefined): GatewayConfig => {
    if (options.config) return options.config;
    return parseGatewayConfig((env ?? {}) as Record<string, unknown>);
  };

  // Explicit origin CORS matching nexus-core allowlists (never wildcard with credentials).
  app.use("*", async (c, next) => {
    const cfg = getConfig(c.env);
    const middleware = cors({
      origin: (origin) =>
        cfg.allowedOrigins.includes(origin) ? origin : "",
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowHeaders: [
        "Authorization",
        "X-API-Key",
        "Content-Type",
        "Idempotency-Key",
        "X-Request-ID",
        "If-None-Match",
      ],
      exposeHeaders: [
        "X-Request-ID",
        "X-Idempotent-Replay",
        "X-RateLimit-Limit",
        "X-RateLimit-Remaining",
        "X-RateLimit-Reset",
        "Retry-After",
        "ETag",
      ],
    });
    return middleware(c, next);
  });

  // Edge gateway own liveness probe returning standard NEXUS Envelope.
  app.get("/gateway/health", (c) => {
    const cfg = getConfig(c.env);
    const requestId = resolveRequestId(c.req.header("x-request-id"));
    const body = envelope(
      { status: "ok", service: "nexus-gateway" },
      requestId,
      cfg.version,
    );
    const headers = new Headers({
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    applySecurityHeaders(headers, requestId);
    return new Response(JSON.stringify(body), { status: 200, headers });
  });

  // Contract-enforced reverse proxy for all NEXUS Core API routes.
  app.all("*", async (c) => {
    const cfg = getConfig(c.env);
    const requestId = resolveRequestId(c.req.header("x-request-id"));
    const url = new URL(c.req.url);
    const match = matchContractRoute(url.pathname, c.req.method);

    if (match.kind === "not_found") {
      const headers = new Headers({
        "Content-Type": "application/problem+json",
        "Cache-Control": "no-store",
      });
      applySecurityHeaders(headers, requestId);
      return new Response(
        JSON.stringify(
          problemDetails(
            404,
            "Not Found",
            "Route is not part of the NEXUS API contract.",
            url.pathname,
            requestId,
          ),
        ),
        { status: 404, headers },
      );
    }

    if (match.kind === "method_not_allowed") {
      const headers = new Headers({
        "Content-Type": "application/problem+json",
        "Cache-Control": "no-store",
        Allow: match.allowed.join(", "),
      });
      applySecurityHeaders(headers, requestId);
      return new Response(
        JSON.stringify(
          problemDetails(
            405,
            "Method Not Allowed",
            `Allowed methods: ${match.allowed.join(", ")}`,
            url.pathname,
            requestId,
          ),
        ),
        { status: 405, headers },
      );
    }

    const upstreamUrl = `${cfg.coreOrigin}${url.pathname}${url.search}`;
    const upstreamHeaders = buildUpstreamHeaders(c.req.raw.headers, requestId);
    const hasBody = !["GET", "HEAD"].includes(c.req.method.toUpperCase());

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

    try {
      const init: RequestInit = {
        method: c.req.method,
        headers: upstreamHeaders,
        redirect: "manual",
        signal: controller.signal,
      };
      if (hasBody) {
        init.body = await c.req.arrayBuffer();
      }
      const upstreamRes = await fetchFn(upstreamUrl, init);
      const clientHeaders = buildClientHeaders(upstreamRes.headers, requestId);

      // Stream SSE directly without buffering; pass through standard responses directly.
      return new Response(upstreamRes.body, {
        status: upstreamRes.status,
        headers: clientHeaders,
      });
    } catch (error: unknown) {
      const isTimeout =
        error instanceof Error && error.name === "AbortError";
      const status = isTimeout ? 504 : 502;
      const title = isTimeout ? "Gateway Timeout" : "Bad Gateway";
      const detail = isTimeout
        ? "Upstream NEXUS core did not respond within the gateway timeout."
        : "Unable to reach upstream NEXUS core.";
      const headers = new Headers({
        "Content-Type": "application/problem+json",
        "Cache-Control": "no-store",
      });
      applySecurityHeaders(headers, requestId);
      return new Response(
        JSON.stringify(
          problemDetails(status, title, detail, url.pathname, requestId),
        ),
        { status, headers },
      );
    } finally {
      clearTimeout(timer);
    }
  });

  return app;
}
