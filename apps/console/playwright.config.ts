import { defineConfig } from "@playwright/test";
export default defineConfig({
  use: {
    actionTimeout: 4000,
    baseURL: "http://127.0.0.1:3198",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    reducedMotion: "reduce",
  },
  webServer: { command: "pnpm start -p 3198", url: "http://127.0.0.1:3198" },
});
