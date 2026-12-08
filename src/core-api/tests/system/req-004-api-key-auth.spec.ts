import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { authHeaders, expectContract } from './support.js';

const PRODUCTS = '/api/v1/products';
const COMPONENT_DIR = fileURLToPath(new URL('../..', import.meta.url));

test.describe('req-004-api-key-auth: reject calls without a valid API key', () => {
  test('AC-1: a missing key and a wrong key both return 401 UNAUTHORIZED', async ({ request }) => {
    const missing = await request.get(PRODUCTS);
    expect(missing.status()).toBe(401);
    const missingBody = (await expectContract('GET', PRODUCTS, missing)) as {
      error: { code: string };
    };
    expect(missingBody.error.code).toBe('UNAUTHORIZED');

    const wrong = await request.get(PRODUCTS, { headers: { 'x-api-key': randomUUID() } });
    expect(wrong.status()).toBe(401);
    const wrongBody = (await expectContract('GET', PRODUCTS, wrong)) as {
      error: { code: string };
    };
    expect(wrongBody.error.code).toBe('UNAUTHORIZED');

    const valid = await request.get(PRODUCTS, { headers: authHeaders() });
    expect(valid.status()).toBe(200);
  });

  test('AC-2: GET /health with no key returns 200 with status ok', async ({ request }) => {
    const response = await request.get('/health');
    expect(response.status()).toBe(200);
    expect(await expectContract('GET', '/health', response)).toEqual({ status: 'ok' });
  });

  test('AC-3: start-up with CORE_API_KEYS unset fails with a message that names it', () => {
    const env = { ...process.env };
    delete env['CORE_API_KEYS'];
    const result = spawnSync('npx', ['tsx', 'src/server.ts'], {
      cwd: COMPONENT_DIR,
      env: { ...env, PORT: '0', HOST: '127.0.0.1' },
      encoding: 'utf8',
      timeout: 30_000,
    });
    expect(result.status).not.toBe(0);
    expect(result.status).not.toBeNull();
    expect(`${result.stderr}${result.stdout}`).toContain('CORE_API_KEYS');
  });
});
