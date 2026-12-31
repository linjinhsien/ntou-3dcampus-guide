import { defineConfig } from '@playwright/test';

// 線上唯讀 smoke 測試設定。沒有 webServer，不啟動任何本機服務。
// 用法：npx playwright test -c playwright.live.config.mjs
export default defineConfig({
  testDir: 'e2e',
  testMatch: 'live-pages.spec.mjs',
  timeout: 60_000,
  workers: 1,
  retries: 0,
  use: {
    baseURL: process.env.PAGES_URL || 'https://ntou-3dcampus-guide.pages.dev',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
});
