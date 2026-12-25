import { z } from "zod";

const demoFlag = z
  .enum(["true", "false"])
  .catch("false")
  .parse(process.env.NEXT_PUBLIC_DEMO_MODE ?? "false");

// Production builds ALWAYS default to live mode; explicit demo mode is only permitted
// when NEXT_PUBLIC_DEMO_MODE=true is intentionally configured outside default builds.
export const demo = demoFlag === "true";

const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").trim();
let parsedBase = "";
if (rawApiUrl) {
  const checked = z.url({ protocol: /^https?$/ }).safeParse(rawApiUrl);
  if (checked.success) {
    parsedBase = checked.data.replace(/\/$/, "");
  }
}

export const base = parsedBase;
export const isApiConfigured = Boolean(parsedBase);
