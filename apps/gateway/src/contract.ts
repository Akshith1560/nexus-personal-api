/**
 * Typed OpenAPI 3.1 contract parity registry for NEXUS Personal API.
 * Keeps the edge proxy fail-closed: unknown paths return 404 and unsupported
 * methods return 405 in RFC 9457 Problem Details format without hitting core.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ContractRoute {
  readonly template: string;
  readonly methods: readonly HttpMethod[];
  readonly stream?: boolean;
}

export const CONTRACT_ROUTES: readonly ContractRoute[] = [
  { template: "/", methods: ["GET"] },
  { template: "/health", methods: ["GET"] },
  { template: "/ready", methods: ["GET"] },
  { template: "/openapi.json", methods: ["GET"] },
  { template: "/docs", methods: ["GET"] },
  { template: "/scalar", methods: ["GET"] },

  // Auth
  { template: "/v1/auth/keys", methods: ["GET", "POST"] },
  { template: "/v1/auth/keys/{ident}", methods: ["DELETE"] },
  { template: "/v1/auth/refresh", methods: ["POST"] },
  { template: "/v1/auth/revoke", methods: ["POST"] },
  { template: "/v1/auth/token", methods: ["POST"] },

  // Profile
  { template: "/v1/profile", methods: ["GET", "PATCH"] },
  { template: "/v1/profile/badge.svg", methods: ["GET"] },
  { template: "/v1/profile/resume", methods: ["GET"] },
  { template: "/v1/profile/status", methods: ["GET", "PUT"] },

  // Catalog
  { template: "/v1/catalog", methods: ["GET", "POST"] },
  { template: "/v1/catalog/stats", methods: ["GET"] },
  { template: "/v1/catalog/{ident}", methods: ["GET", "PATCH", "DELETE"] },

  // Hub
  { template: "/v1/hub/bookmarks", methods: ["GET", "POST"] },
  { template: "/v1/hub/bookmarks/{ident}", methods: ["GET", "PATCH", "DELETE"] },
  { template: "/v1/hub/bookmarks/{ident}/restore", methods: ["POST"] },
  { template: "/v1/hub/expenses", methods: ["GET", "POST"] },
  { template: "/v1/hub/expenses/summary", methods: ["GET"] },
  { template: "/v1/hub/expenses/{ident}", methods: ["PATCH", "DELETE"] },
  { template: "/v1/hub/export", methods: ["GET"] },
  { template: "/v1/hub/habits", methods: ["GET", "POST"] },
  { template: "/v1/hub/habits/{ident}", methods: ["PATCH", "DELETE"] },
  { template: "/v1/hub/habits/{ident}/checkin", methods: ["POST"] },
  { template: "/v1/hub/habits/{ident}/stats", methods: ["GET"] },
  { template: "/v1/hub/import", methods: ["POST"] },
  { template: "/v1/hub/notes", methods: ["GET", "POST"] },
  { template: "/v1/hub/notes/{ident}", methods: ["GET", "PATCH", "DELETE"] },
  { template: "/v1/hub/notes/{ident}/revisions", methods: ["GET"] },

  // AI
  { template: "/v1/ai/complete", methods: ["POST"] },
  { template: "/v1/ai/prompts", methods: ["GET", "POST"] },
  { template: "/v1/ai/prompts/{slug}", methods: ["GET", "PATCH", "DELETE"] },
  { template: "/v1/ai/providers", methods: ["GET"] },
  { template: "/v1/ai/runs", methods: ["GET"] },
  { template: "/v1/ai/stream", methods: ["POST"], stream: true },

  // System & Webhooks
  { template: "/v1/system/audit", methods: ["GET"] },
  { template: "/v1/system/backup/status", methods: ["GET"] },
  { template: "/v1/system/metrics", methods: ["GET"] },
  { template: "/v1/system/webhooks", methods: ["GET", "POST"] },
  { template: "/v1/system/webhooks/dispatch", methods: ["POST"] },
  { template: "/v1/system/webhooks/{webhook_id}", methods: ["DELETE"] },
  { template: "/v1/system/webhooks/{webhook_id}/deliveries", methods: ["GET"] },
  { template: "/v1/system/webhooks/{webhook_id}/test", methods: ["POST"] },
];

interface CompiledRoute {
  readonly route: ContractRoute;
  readonly regex: RegExp;
}

function compileTemplate(template: string): RegExp {
  const escaped = template.replace(/[.*+?^${}()|[\]\\]/g, (ch) => {
    if (ch === "{" || ch === "}") return ch;
    return `\\${ch}`;
  });
  const pattern = escaped.replace(/\{[^/]+\}/g, "[^/]+");
  return new RegExp(`^${pattern}$`);
}

// Match static routes before parameterized routes so /v1/catalog/stats wins over /v1/catalog/{ident}
const COMPILED_ROUTES: readonly CompiledRoute[] = [...CONTRACT_ROUTES]
  .sort((a, b) => {
    const aParams = (a.template.match(/\{/g) ?? []).length;
    const bParams = (b.template.match(/\{/g) ?? []).length;
    if (aParams !== bParams) return aParams - bParams;
    return b.template.length - a.template.length;
  })
  .map((route) => ({ route, regex: compileTemplate(route.template) }));

export type RouteMatch =
  | { kind: "matched"; route: ContractRoute }
  | { kind: "method_not_allowed"; allowed: readonly HttpMethod[] }
  | { kind: "not_found" };

export function matchContractRoute(pathname: string, method: string): RouteMatch {
  const upper = method.toUpperCase() as HttpMethod;
  const matchedRoutes: ContractRoute[] = [];
  for (const compiled of COMPILED_ROUTES) {
    if (compiled.regex.test(pathname)) {
      if (compiled.route.methods.includes(upper)) {
        return { kind: "matched", route: compiled.route };
      }
      matchedRoutes.push(compiled.route);
    }
  }
  if (matchedRoutes.length > 0) {
    const allowed = Array.from(
      new Set(matchedRoutes.flatMap((r) => r.methods)),
    );
    return { kind: "method_not_allowed", allowed };
  }
  return { kind: "not_found" };
}

export interface ProblemDetails {
  type: "about:blank";
  title: string;
  status: number;
  detail: string;
  instance: string;
  request_id: string;
}

export function problemDetails(
  status: number,
  title: string,
  detail: string,
  instance: string,
  requestId: string,
): ProblemDetails {
  return {
    type: "about:blank",
    title,
    status,
    detail,
    instance,
    request_id: requestId,
  };
}

export interface Envelope<T> {
  data: T;
  meta: {
    request_id: string;
    timestamp: string;
    version: string;
  };
}

export function envelope<T>(
  data: T,
  requestId: string,
  version: string,
): Envelope<T> {
  return {
    data,
    meta: {
      request_id: requestId,
      timestamp: new Date().toISOString(),
      version,
    },
  };
}
