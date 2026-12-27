// REQ-1602 AC-3: a started core-api refuses the right key after too many wrong ones (ADR-0045).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PORT = Number(process.env['CORE_API_LIMIT_PORT'] ?? 3005);
const URL_UNDER_TEST = `http://127.0.0.1:${PORT}`;

test('req-1602-rate-limit AC-3: three wrong keys block the right key over HTTP', async ({ request }) => {
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    cwd: ROOT,
    env: {
      PATH: process.env['PATH'],
      CORE_API_KEYS: 'limit-spec-key',
      PORT: String(PORT),
      AUTH_FAILURES_PER_MINUTE: '3',
      OTEL_SDK_DISABLED: 'true',
    },
    stdio: 'ignore',
  });
  try {
    await expect
      .poll(() => request.get(`${URL_UNDER_TEST}/health`).then((r) => r.status()).catch(() => 0), { timeout: 20_000 })
      .toBe(200);
    const list = (key: string) => request.get(`${URL_UNDER_TEST}/api/v1/products`, { headers: { 'x-api-key': key } });
    expect((await list('limit-spec-key')).status()).toBe(200);
    for (let i = 0; i < 3; i += 1) expect((await list(`guess-${i}`)).status()).toBe(401);
    const refused = await list('limit-spec-key');
    expect(refused.status()).toBe(429);
    expect(Number(refused.headers()['retry-after'])).toBeGreaterThan(0);
    expect((await refused.json()).error.code).toBe('RATE_LIMITED');
  } finally {
    child.kill('SIGTERM');
  }
});
