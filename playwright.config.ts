import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/visual",
  snapshotDir: "tests/visual/snapshots",
  use: {
    baseURL: "http://localhost:1786",
  },
  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.01,
    },
  },
  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium" },
    },
  ],
  webServer: {
    command: "pnpm vite --port 1786 --strictPort",
    port: 1786,
    reuseExistingServer: false,
  },
});
