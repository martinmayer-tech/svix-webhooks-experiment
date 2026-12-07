import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { parse } from 'yaml';
import { expectContract } from './support.js';

const CONTRACT_FILE = fileURLToPath(new URL('../../openapi.yaml', import.meta.url));
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const;

function apiOperations(): { method: string; path: string }[] {
  const doc = parse(readFileSync(CONTRACT_FILE, 'utf8')) as {
    paths: Record<string, Record<string, unknown>>;
  };
  return Object.entries(doc.paths)
    .filter(([path]) => path.startsWith('/api/v1/'))
    .flatMap(([path, item]) =>
      METHODS.filter((method) => method in item).map((method) => ({
        method: method.toUpperCase(),
        path,
      })),
    );
}

test.describe('nfr-002-auth-coverage: every /api/v1/ operation needs an API key', () => {
  test('every /api/v1/ operation in the contract returns 401 UNAUTHORIZED with no key', async ({
    request,
  }) => {
    const operations = apiOperations();
    // Guard against a loop that checks nothing: the contract holds five product operations.
    expect(operations.length).toBeGreaterThanOrEqual(5);

    for (const { method, path } of operations) {
      const url = path.replace('{id}', randomUUID());
      const response = await request.fetch(url, { method, data: method === 'GET' ? undefined : {} });
      expect(response.status(), `${method} ${path}`).toBe(401);
      const body = (await expectContract(method, path, response)) as { error: { code: string } };
      expect(body.error.code, `${method} ${path}`).toBe('UNAUTHORIZED');
    }
  });
});
