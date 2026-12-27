import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

// The end-to-end suite needs a real Svix server that may deliver to loopback (ADR-0015, ADR-0019).
// CI starts it before this suite. Locally, start Svix as the partner-receiver README says and export
// both variables. A missing one stops the run here, before any test, so the suite never passes silently.
for (const name of ['SVIX_SERVER_URL', 'SVIX_JWT_SECRET']) {
  if (!process.env[name]) {
    throw new Error(`${name} must be set for the end-to-end system tests. See src/end-to-end/playwright.config.ts.`);
  }
}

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

const fresh = (prefix: string) => `${prefix}-${randomBytes(18).toString('base64url')}`;

// Playwright loads this file again in each worker. `??=` keeps one value of each kind per run.
// Each value is made for this run only. The secret scan looks for every one of them.
process.env['E2E_TEST_SVIX_TOKEN'] ??= svixToken(process.env['SVIX_JWT_SECRET'] ?? '');
process.env['E2E_TEST_CORE_API_KEY'] ??= randomUUID();
process.env['E2E_TEST_OPERATOR_TOKEN'] ??= randomBytes(32).toString('base64url');
process.env['E2E_TEST_BEARER_TOKEN'] ??= fresh('bearer');
process.env['E2E_TEST_API_KEY'] ??= fresh('key');
process.env['E2E_TEST_BASIC_PASSWORD'] ??= fresh('pass');
for (const port of [3810, 3811, 3812, 3813]) {
  process.env[`E2E_TEST_READ_TOKEN_${port}`] ??= randomBytes(32).toString('base64url');
  process.env[`E2E_TEST_SIGN_IN_TOKEN_${port}`] ??= randomBytes(32).toString('base64url');
}

// The spec starts fake AWS and the twelve processes itself, not through `webServer`.
// `webServer` passes the whole runner environment to each command, and no child may inherit an AWS_
// value. Each receiver also needs its endpoint's signing secret, which exists only after registration.
// Chromium gets the same short allowlist as each service child, so no runner AWS_ value or token reaches it.
const BROWSER_KEYS = ['PATH', 'HOME', 'TMPDIR', 'LANG', 'TZ'];
const browserEnv: Record<string, string> = {};
for (const name of BROWSER_KEYS) {
  const value = process.env[name];
  if (value !== undefined) browserEnv[name] = value;
}

export default defineConfig({
  testDir: './tests/system',
  // Deletes the Svix applications of the run (REQ-2003).
  globalSetup: '../webhook-dispatcher/tests/system/svix-clean-up.ts',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 120_000,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], trace: 'off', launchOptions: { env: browserEnv } },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
