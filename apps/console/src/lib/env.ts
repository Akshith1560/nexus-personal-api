import { z } from "zod";
export const demo =
  z
    .enum(["true", "false"])
    .parse(process.env.NEXT_PUBLIC_DEMO_MODE ?? "true") === "true";
export const base = demo
  ? ""
  : z
      .url({ protocol: /^https?$/ })
      .parse(process.env.NEXT_PUBLIC_API_URL)
      .replace(/\/$/, "");
