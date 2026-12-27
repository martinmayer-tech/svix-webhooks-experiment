import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { defineConfig } from '@playwright/test';

// The REQ-805 trace flow needs an ADOT collector on TRACE_COLLECTOR_URL (ADR-0028) and a real Svix
// server that may deliver to loopback (ADR-0015, ADR-0019). CI starts both before this suite. Locally,
// start Svix as the partner-receiver README says and export the three variables below. If no collector
// answers at TRACE_COLLECTOR_URL, the spec starts its own container from collector/test.yaml.
for (const name of ['TRACE_COLLECTOR_URL', 'SVIX_SERVER_URL', 'SVIX_JWT_SECRET']) {
  if (!process.env[name]) {
    throw new Error(`${name} must be set for the tracing system tests. See src/tracing/playwright.config.ts.`);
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

// Playwright loads this file again in each worker. `??=` keeps one value of each kind per run.
// Each value is made for this run only, and the span scan looks for every one of them.
process.env['TRACE_TEST_SVIX_TOKEN'] ??= svixToken(process.env['SVIX_JWT_SECRET'] ?? '');
process.env['TRACE_TEST_CORE_API_KEY'] ??= randomUUID();
process.env['TRACE_TEST_OPERATOR_TOKEN'] ??= randomBytes(32).toString('base64url');
process.env['TRACE_TEST_READ_TOKEN'] ??= randomBytes(32).toString('base64url');
process.env['TRACE_TEST_SIGN_IN_TOKEN'] ??= randomBytes(32).toString('base64url');
process.env['TRACE_TEST_ENDPOINT_TOKEN'] ??= `bearer-${randomBytes(18).toString('base64url')}`;

// The spec starts the sink, fake AWS, and the six services itself, not through `webServer`.
// `webServer` passes the whole runner environment to each command, and no child may inherit an AWS_
// value. The receiver also needs the endpoint's signing secret, which exists only after registration.
export default defineConfig({
  testDir: './tests/system',
  // Deletes the Svix applications of the run (REQ-2003).
  globalSetup: '../webhook-dispatcher/tests/system/svix-clean-up.ts',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 120_000,
  reporter: 'list',
  use: { trace: 'off' },
});
