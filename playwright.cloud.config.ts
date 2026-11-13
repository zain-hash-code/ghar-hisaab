import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/cloud",
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:3102", channel: "chrome", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true, screenshot: "only-on-failure" },
});
