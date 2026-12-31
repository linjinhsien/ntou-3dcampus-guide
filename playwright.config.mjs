import { defineConfig } from '@playwright/test';

const apache = process.env.APACHE_TEST_URL;
const args = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
if (apache) args.push(`--ignore-certificate-errors-spki-list=${process.env.APACHE_TEST_SPKI}`);

export default defineConfig({
  testDir: 'e2e',
  // 線上 smoke 只對已上線網址執行，請用 `npm run test:live`。
  testIgnore: 'live-pages.spec.mjs',
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL: apache || 'http://localhost:4173',
    launchOptions: { args, executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: apache ? undefined : { command: 'npm run build && npm run preview', url: 'http://localhost:4173', reuseExistingServer: false, timeout: 120_000 },
});
