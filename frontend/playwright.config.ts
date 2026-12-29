import { defineConfig } from "@playwright/test";

const publishing = "moderation.spec.ts";
const timed = "performance.spec.ts";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3105",
    locale: "tr-TR",
  },
  projects: [
    { name: "app", testIgnore: [publishing, timed] },
    // Published cards lead the shared feed, and the other files rely on its order.
    { name: "publishing", testMatch: publishing, dependencies: ["app"] },
    // Other tests running beside it would slow the measured pages down.
    { name: "performance", testMatch: timed, dependencies: ["publishing"] },
  ],
});
