import { expect, test, type APIRequestContext } from '@playwright/test';
import { authHeaders, createProduct, expectContract, type Product, type ProductPage } from './support.js';

const PRODUCTS = '/api/v1/products';

async function listPage(
  request: APIRequestContext,
  query: string,
): Promise<ProductPage> {
  const response = await request.get(`${PRODUCTS}?${query}`, { headers: authHeaders() });
  expect(response.status()).toBe(200);
  return (await expectContract('GET', PRODUCTS, response)) as ProductPage;
}

/** Read the whole store in pages of 100, in the order the API returns it. */
async function listAll(request: APIRequestContext): Promise<Product[]> {
  const all: Product[] = [];
  for (let offset = 0; ; ) {
    const page = await listPage(request, `limit=100&offset=${offset}`);
    all.push(...page.data);
    if (page.pagination.next === undefined) {
      return all;
    }
    offset = page.pagination.next;
  }
}

/** Create `count` products and return them in the API's order: createdAt, then id. */
async function createOrdered(request: APIRequestContext, count: number): Promise<Product[]> {
  const created: Product[] = [];
  for (let i = 0; i < count; i += 1) {
    created.push(await createProduct(request));
  }
  return created.sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}

test.describe('req-002-list-pagination: list products with offset pagination', () => {
  // AC-1 (empty list) is not repeated here. The server's store is shared across tests, so none
  // can assume it is empty. tests/unit/test-req-002-list-pagination.test.ts covers that case.

  test('AC-2: limit=2&offset=2 over 5 created products returns the third and fourth', async ({
    request,
  }) => {
    const before = (await listPage(request, 'limit=1')).pagination.total;
    const mine = await createOrdered(request, 5);

    const all = await listAll(request);
    expect(all).toHaveLength(before + 5);
    // No other test runs at the same time, so the five products sit side by side.
    const start = all.findIndex((product) => product.id === mine[0]?.id);
    expect(all.slice(start, start + 5).map((p) => p.id)).toEqual(mine.map((p) => p.id));

    const offset = start + 2;
    const page = await listPage(request, `limit=2&offset=${offset}`);
    expect(page.data.map((p) => p.id)).toEqual([mine[2]?.id, mine[3]?.id]);
    expect(page.pagination).toEqual({
      total: before + 5,
      limit: 2,
      offset,
      next: offset + 2,
      previous: Math.max(0, offset - 2),
    });
  });

  test('a first page omits previous and a last page omits next', async ({ request }) => {
    await createOrdered(request, 3);
    const { total } = (await listPage(request, 'limit=1')).pagination;

    const first = await listPage(request, 'limit=2&offset=0');
    expect(first.pagination).not.toHaveProperty('previous');
    expect(first.pagination.next).toBe(2);

    const last = await listPage(request, `limit=2&offset=${total - 1}`);
    expect(last.data).toHaveLength(1);
    expect(last.pagination).not.toHaveProperty('next');
    expect(last.pagination.previous).toBe(total - 3);
  });

  test('AC-3: limit=0 returns 400 VALIDATION_ERROR', async ({ request }) => {
    const response = await request.get(`${PRODUCTS}?limit=0`, { headers: authHeaders() });
    expect(response.status()).toBe(400);
    const error = (await expectContract('GET', PRODUCTS, response)) as { error: { code: string } };
    expect(error.error.code).toBe('VALIDATION_ERROR');
  });
});
