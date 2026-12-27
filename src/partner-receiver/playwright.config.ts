import { createHmac, randomBytes } from 'node:crypto';
import { defineConfig } from '@playwright/test';

// The receiver system tests need a real Svix server (ADR-0015) that may deliver to loopback (ADR-0019).
// Locally, start Svix server v1.105.0 with SVIX_WHITELIST_SUBNETS='["127.0.0.1/32"]' and export these two variables.
const svixServerUrl = process.env['SVIX_SERVER_URL'];
const jwtSecret = process.env['SVIX_JWT_SECRET'];
if (!svixServerUrl || !jwtSecret) {
  throw new Error('SVIX_SERVER_URL and SVIX_JWT_SECRET must be set for the partner-receiver system tests.');
}

const portalPort = 3200;
const portalURL = `http://127.0.0.1:${portalPort}`;

function base64url(value: string | Buffer): string {
  return Buffer.from(value).toString('base64url');
}

/** Signs an HS256 token the way `svix-server jwt generate` does, for the server's default organisation. */
function svixToken(secret: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const claims = base64url(
    JSON.stringify({ iat: now, nbf: now, exp: now + 3600, iss: 'svix-server', sub: 'org_23rb8YdGqMT0qIzpgGwdXfHirMu' }),
  );
  const signature = base64url(createHmac('sha256', secret).update(`${header}.${claims}`).digest());
  return `${header}.${claims}.${signature}`;
}

// Playwright loads this file again in each worker. `??=` keeps one value of each kind per run.
process.env['RECEIVER_TEST_SVIX_TOKEN'] ??= svixToken(jwtSecret);
process.env['RECEIVER_TEST_OPERATOR_TOKEN'] ??= randomBytes(32).toString('base64url');
process.env['RECEIVER_TEST_READ_TOKEN'] ??= randomBytes(32).toString('base64url');
process.env['RECEIVER_TEST_SIGN_IN_TOKEN'] ??= randomBytes(32).toString('base64url');
process.env['RECEIVER_TEST_PORTAL_URL'] = portalURL;

// Only the portal starts here. The four receivers need each endpoint's signing secret, which exists only
// after the spec registers the endpoint, so the spec starts them. The spec also starts the BFF, so it can
// capture the BFF log for the secret scan (REQ-506 AC-3). The spec stops every process it starts.
export default defineConfig({
  testDir: './tests/system',
  // Deletes the Svix applications of the run (REQ-2003).
  globalSetup: '../webhook-dispatcher/tests/system/svix-clean-up.ts',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: 'list',
  use: { trace: 'off' },
  webServer: [
    {
      command: 'npx tsx src/server.ts',
      cwd: '../partner-portal',
      url: `${portalURL}/health`,
      reuseExistingServer: false,
      env: {
        SVIX_SERVER_URL: svixServerUrl,
        SVIX_AUTH_TOKEN: process.env['RECEIVER_TEST_SVIX_TOKEN'],
        PORTAL_OPERATOR_TOKEN: process.env['RECEIVER_TEST_OPERATOR_TOKEN'],
        // The specs send over 600 requests a minute from one address (ADR-0045).
        RATE_LIMIT_PER_MINUTE: '100000',
        PORTAL_ALLOW_HTTP: 'true',
        PORTAL_ALLOW_PRIVATE_HOSTS: 'true',
        PORT: String(portalPort),
        HOST: '127.0.0.1',
      },
    },
  ],
});
