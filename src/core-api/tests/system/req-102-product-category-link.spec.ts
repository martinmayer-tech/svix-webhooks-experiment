import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import {
  authHeaders,
  createCategory,
  createProduct,
  expectContract,
  type ErrorBody,
  type Product,
  type ProductPage,
} from './support.js';

const PRODUCTS = '/api/v1/products';
const PRODUCT = '/api/v1/products/{id}';

async function listProducts(request: APIRequestContext, query: string): Promise<ProductPage> {
  const response = await request.get(`${PRODUCTS}?${query}`, { headers: authHeaders() });
  expect(response.status()).toBe(200);
  return (await expectContract('GET', PRODUCTS, response)) as ProductPage;
}

test.describe('req-002-product-category-link: link a product to a category and filter by it', () => {
  test('AC-1: filtering by categoryId returns only the products of that category', async ({
    request,
  }) => {
    const categoryA = await createCategory(request);
    const categoryB = await createCategory(request);
    const inA = [
      await createProduct(request, { categoryId: categoryA.id }),
      await createProduct(request, { categoryId: categoryA.id }),
    ];
    const inB = await createProduct(request, { categoryId: categoryB.id });
    await createProduct(request); // no category: must not appear in either filter

    const page = await listProducts(request, `categoryId=${categoryA.id}&limit=100`);
    expect(page.pagination.total).toBe(2);
    expect(page.data.map((product) => product.id).sort()).toEqual(inA.map((p) => p.id).sort());
    for (const product of page.data) {
      expect(product.categoryId).toBe(categoryA.id);
    }
    expect(page.data.map((product) => product.id)).not.toContain(inB.id);
  });

  test('AC-2: a categoryId that names no category returns 422 REFERENCE_NOT_FOUND', async ({
    request,
  }) => {
    const before = (await listProducts(request, 'limit=1')).pagination.total;
    const missingId = randomUUID();

    const response = await request.post(PRODUCTS, {
      headers: authHeaders(),
      data: {
        name: `orphan ${missingId}`,
        price: { amount: 500, currency: 'GBP' },
        categoryId: missingId,
      },
    });
    expect(response.status()).toBe(422);
    const error = (await expectContract('POST', PRODUCTS, response)) as ErrorBody;
    expect(error.error.code).toBe('REFERENCE_NOT_FOUND');
    expect(error.error.details?.map((detail) => detail.field)).toContain('categoryId');

    expect((await listProducts(request, 'limit=1')).pagination.total).toBe(before);
    expect((await listProducts(request, `categoryId=${missingId}`)).pagination.total).toBe(0);
  });

  test('AC-3: patching categoryId to null returns 200 and the product has no categoryId', async ({
    request,
  }) => {
    const category = await createCategory(request);
    const product = await createProduct(request, { categoryId: category.id });
    expect(product.categoryId).toBe(category.id);

    const patched = await request.patch(`${PRODUCTS}/${product.id}`, {
      headers: authHeaders(),
      data: { categoryId: null },
    });
    expect(patched.status()).toBe(200);
    const unlinked = (await expectContract('PATCH', PRODUCT, patched)) as Product;
    expect(unlinked).not.toHaveProperty('categoryId');

    const read = await request.get(`${PRODUCTS}/${product.id}`, { headers: authHeaders() });
    expect(read.status()).toBe(200);
    expect(await expectContract('GET', PRODUCT, read)).not.toHaveProperty('categoryId');

    const inCategory = await listProducts(request, `categoryId=${category.id}&limit=100`);
    expect(inCategory.data.map((p) => p.id)).not.toContain(product.id);
  });
});
