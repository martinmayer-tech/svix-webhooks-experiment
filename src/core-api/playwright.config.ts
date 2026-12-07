import { randomUUID } from 'node:crypto';
import { defineConfig } from '@playwright/test';

const port = Number(process.env['CORE_API_PORT'] ?? 3000);
const baseURL = `http://127.0.0.1:${port}`;

// One key per run. Playwright loads this file again in each worker. The worker already holds the
// key from the parent process, so `??=` keeps the same key in every process.
process.env['CORE_API_TEST_KEY'] ??= randomUUID();
const apiKey = process.env['CORE_API_TEST_KEY'];

export default defineConfig({
  testDir: './tests/system',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { baseURL },
  webServer: {
    command: 'npx tsx src/server.ts',
    url: `${baseURL}/health`,
    reuseExistingServer: false,
    env: {
      CORE_API_KEYS: apiKey,
      PORT: String(port),
      HOST: '127.0.0.1',
    },
  },
});
