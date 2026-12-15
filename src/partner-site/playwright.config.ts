import { defineConfig, devices } from '@playwright/test';

// The site system tests need no Svix server. Each spec starts its own partner-receiver on port 3300 and
// partner-bff on port 3400 (tests/system/support.ts). Only the site starts here, on port 3500.
const sitePort = 3500;
const siteURL = `http://127.0.0.1:${sitePort}`;

export default defineConfig({
  testDir: './tests/system',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: siteURL, trace: 'off' },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    {
      command: 'npx tsx src/server.ts',
      url: `${siteURL}/health`,
      reuseExistingServer: false,
      env: {
        SITE_BFF_URL: 'http://127.0.0.1:3400',
        PORT: String(sitePort),
        HOST: '127.0.0.1',
      },
    },
  ],
});
