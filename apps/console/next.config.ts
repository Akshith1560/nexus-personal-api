import type { NextConfig } from "next";

const config = {
  devIndicators: false,
  experimental: { cpus: 2 },
} satisfies NextConfig;

export default config;
