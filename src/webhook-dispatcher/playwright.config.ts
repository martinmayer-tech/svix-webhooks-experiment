import { createHmac, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

// The dispatch flow needs a real Svix server (ADR-0015). CI runs it as a service container.
// Locally, start Svix server v1.105.0 with PostgreSQL and export these two variables first.
const svixServerUrl = process.env['SVIX_SERVER_URL'];
const jwtSecret = process.env['SVIX_JWT_SECRET'];
if (!svixServerUrl || !jwtSecret) {
  throw new Error(
    'SVIX_SERVER_URL and SVIX_JWT_SECRET must be set for the webhook-dispatcher system tests. See src/webhook-dispatcher/docs/README.md.',
  );
}

const fakePort = Number(process.env['FAKE_AWS_PORT'] ?? 4020);
const coreApiPort = Number(process.env['DISPATCH_CORE_API_PORT'] ?? 3001);
const dispatcherPort = Number(process.env['DISPATCHER_PORT'] ?? 3100);
const fakeURL = `http://127.0.0.1:${fakePort}`;
const coreApiURL = `http://127.0.0.1:${coreApiPort}`;
const dispatcherURL = `http://127.0.0.1:${dispatcherPort}`;
const queueUrl = `${fakeURL}/000000000000/svix-webhooks-experiment-dispatch`;

function base64url(value: string | Buffer): string {
  return Buffer.from(value).toString('base64url');
}

/**
 * Signs an HS256 token the way `svix-server jwt generate` does, for the server's default organisation.
 * The secret is made per CI run, so the token lives only as long as the run.
 */
function svixToken(secret: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const claims = base64url(
    JSON.stringify({ iat: now, nbf: now, exp: now + 3600, iss: 'svix-server', sub: 'org_23rb8YdGqMT0qIzpgGwdXfHirMu' }),
  );
  const signature = base64url(createHmac('sha256', secret).update(`${header}.${claims}`).digest());
  return `${header}.${claims}.${signature}`;
}

// Playwright loads this file again in each worker. `??=` keeps one key and one token per run.
process.env['DISPATCH_CORE_API_KEY'] ??= randomUUID();
process.env['DISPATCH_SVIX_TOKEN'] ??= svixToken(jwtSecret);
const apiKey = process.env['DISPATCH_CORE_API_KEY'];
const svixAuthToken = process.env['DISPATCH_SVIX_TOKEN'];

// The specs call each service directly, so they read the URLs from here.
process.env['DISPATCH_FAKE_AWS_URL'] = fakeURL;
process.env['DISPATCH_CORE_API_URL'] = coreApiURL;

// These are not credentials. The SDKs need a key pair to sign, and the fake ignores the signature.
const dummyAws = { AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test', AWS_REGION: 'eu-west-2' };

export default defineConfig({
  testDir: './tests/system',
  // Deletes the Svix applications of the run (REQ-2003).
  globalSetup: './tests/system/svix-clean-up.ts',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: 'list',
  use: { baseURL: dispatcherURL },
  webServer: [
    {
      command: 'npx tsx tests/system/fake-aws.ts',
      url: `${fakeURL}/_health`,
      reuseExistingServer: false,
      env: { FAKE_AWS_PORT: String(fakePort) },
    },
    {
      command: 'npx tsx ../core-api/src/server.ts',
      url: `${coreApiURL}/health`,
      reuseExistingServer: false,
      env: {
        ...dummyAws,
        CORE_API_KEYS: apiKey,
        // The specs send over 600 requests a minute from one address (ADR-0045).
        RATE_LIMIT_PER_MINUTE: '100000',
        PORT: String(coreApiPort),
        HOST: '127.0.0.1',
        EVENTS_PUBLISHER: 'eventbridge',
        EVENT_BUS_NAME: 'svix-webhooks-experiment-dispatch-test',
        EVENT_OUTBOX_FILE: join(tmpdir(), `core-api-${randomUUID()}.jsonl`),
        EVENTBRIDGE_ENDPOINT: fakeURL,
      },
    },
    {
      command: 'npx tsx src/server.ts',
      url: `${dispatcherURL}/health`,
      reuseExistingServer: false,
      env: {
        ...dummyAws,
        SQS_QUEUE_URL: queueUrl,
        SQS_ENDPOINT: fakeURL,
        SQS_WAIT_SECONDS: '1',
        SVIX_SERVER_URL: svixServerUrl,
        SVIX_AUTH_TOKEN: svixAuthToken,
        PORT: String(dispatcherPort),
        HOST: '127.0.0.1',
      },
    },
  ],
});
