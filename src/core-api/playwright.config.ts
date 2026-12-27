import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

const port = Number(process.env['CORE_API_PORT'] ?? 3000);
const baseURL = `http://127.0.0.1:${port}`;
const fakePort = Number(process.env['FAKE_EVENTBRIDGE_PORT'] ?? 4010);
const fakeURL = `http://127.0.0.1:${fakePort}`;
const busName = 'svix-webhooks-experiment-test';

// One key per run. Playwright loads this file again in each worker. The worker already holds the
// key from the parent process, so `??=` keeps the same key in every process.
process.env['CORE_API_TEST_KEY'] ??= randomUUID();
const apiKey = process.env['CORE_API_TEST_KEY'];

// The specs read the fake bus and the bus name from these, because they call the fake directly.
process.env['FAKE_EVENTBRIDGE_URL'] = fakeURL;
process.env['EVENT_BUS_NAME_UNDER_TEST'] = busName;

export default defineConfig({
  testDir: './tests/system',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { baseURL },
  webServer: [
    {
      command: 'npx tsx tests/system/fake-eventbridge.ts',
      url: `${fakeURL}/_health`,
      reuseExistingServer: false,
      env: { FAKE_EVENTBRIDGE_PORT: String(fakePort) },
    },
    {
      command: 'npx tsx src/server.ts',
      url: `${baseURL}/health`,
      reuseExistingServer: false,
      env: {
        CORE_API_KEYS: apiKey,
        // The specs send over 600 requests a minute from one address (ADR-0045).
        RATE_LIMIT_PER_MINUTE: '100000',
        // req-004 sends a missing and a wrong key to every route. req-1602 starts its own server for the limit.
        AUTH_FAILURES_PER_MINUTE: '1000',
        PORT: String(port),
        HOST: '127.0.0.1',
        EVENTS_PUBLISHER: 'eventbridge',
        EVENT_BUS_NAME: busName,
        EVENT_OUTBOX_FILE: join(tmpdir(), `core-api-${randomUUID()}.jsonl`),
        AWS_REGION: 'eu-west-2',
        EVENTBRIDGE_ENDPOINT: fakeURL,
        // These are not credentials. The SDK needs a key pair to sign, and the fake ignores the signature.
        AWS_ACCESS_KEY_ID: 'test',
        AWS_SECRET_ACCESS_KEY: 'test',
      },
    },
  ],
});
