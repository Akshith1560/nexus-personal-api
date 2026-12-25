/**
 * Strict inbound & outbound header allowlists for the NEXUS edge proxy.
 * Any header outside the allowlist — including hop-by-hop headers, cookies,
 * spoofable client IP headers (X-Forwarded-For, X-Real-IP, Forwarded, etc.),
 * and internal upstream fingerprinting headers — is stripped unconditionally.
 */

export const INBOUND_HEADER_ALLOWLIST: ReadonlySet<string> = new Set([
  "accept",
  "accept-language",
  "authorization",
  "content-type",
  "idempotency-key",
  "if-none-match",
  "x-api-key",
  "x-request-id",
]);

export const OUTBOUND_HEADER_ALLOWLIST: ReadonlySet<string> = new Set([
  "cache-control",
  "content-disposition",
  "content-type",
  "etag",
  "retry-after",
  "x-idempotent-replay",
  "x-ratelimit-limit",
  "x-ratelimit-remaining",
  "x-ratelimit-reset",
  "x-request-id",
]);

export const SECURITY_RESPONSE_HEADERS: Readonly<Record<string, string>> = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

const REQUEST_ID_PATTERN = /^[\w.-]{1,80}$/;

export function resolveRequestId(supplied: string | null | undefined): string {
  if (supplied && REQUEST_ID_PATTERN.test(supplied)) {
    return supplied;
  }
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "")
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `gw_${random}`;
}

export function buildUpstreamHeaders(
  inbound: Headers,
  requestId: string,
): Headers {
  const out = new Headers();
  inbound.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (INBOUND_HEADER_ALLOWLIST.has(lower)) {
      out.set(lower, value);
    }
  });
  out.set("x-request-id", requestId);
  out.set("x-nexus-gateway", "1");
  return out;
}

export function buildClientHeaders(
  upstream: Headers,
  requestId: string,
): Headers {
  const out = new Headers();
  upstream.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (OUTBOUND_HEADER_ALLOWLIST.has(lower)) {
      out.set(lower, value);
    }
  });
  out.set("x-request-id", upstream.get("x-request-id") ?? requestId);
  for (const [key, value] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    out.set(key, value);
  }
  return out;
}
