import { z } from "zod";

const originUrlSchema = z
  .string()
  .trim()
  .url("NEXUS_CORE_ORIGIN must be a valid http(s) URL")
  .refine(
    (value) => value.startsWith("http://") || value.startsWith("https://"),
    "NEXUS_CORE_ORIGIN must use http:// or https://",
  )
  .transform((value) => value.replace(/\/+$/, ""));

const rawConfigSchema = z.object({
  NEXUS_CORE_ORIGIN: originUrlSchema,
  ALLOWED_ORIGINS: z.string().optional().default(""),
  GATEWAY_TIMEOUT_MS: z.coerce.number().int().min(500).max(30_000).default(15_000),
  GATEWAY_VERSION: z.string().trim().min(1).max(32).default("1.0.0"),
});

export interface GatewayConfig {
  coreOrigin: string;
  allowedOrigins: readonly string[];
  timeoutMs: number;
  version: string;
}

export function parseGatewayConfig(env: Record<string, unknown>): GatewayConfig {
  const parsed = rawConfigSchema.parse(env);
  const allowedOrigins = parsed.ALLOWED_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0 && origin !== "*");

  return {
    coreOrigin: parsed.NEXUS_CORE_ORIGIN,
    allowedOrigins,
    timeoutMs: parsed.GATEWAY_TIMEOUT_MS,
    version: parsed.GATEWAY_VERSION,
  };
}
