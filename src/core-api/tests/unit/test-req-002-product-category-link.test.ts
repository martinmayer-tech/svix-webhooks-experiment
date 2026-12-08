import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

describe('req-002-product-category-link: a product names an optional category and the list filters by it', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
  });

  afterEach(async () => {
    await app?.close();
  });

  async function createCategory(slug: string): Promise<string> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/categories',
      headers,
      payload: { name: slug, slug },
    });
    expect(response.statusCode).toBe(201);
    return response.json().id;
  }

  async function createProduct(name: string, categoryId?: string): Promise<string> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: {
        name,
        price: { amount: 500, currency: 'GBP' },
        ...(categoryId ? { categoryId } : {}),
      },
    });
    expect(response.statusCode).toBe(201);
    return response.json().id;
  }

  it('AC-1: listing products with categoryId A returns the 2 products of A and total 2', async () => {
    const categoryA = await createCategory('category-a');
    const categoryB = await createCategory('category-b');
    const a1 = await createProduct('Trowel', categoryA);
    const a2 = await createProduct('Rake', categoryA);
    await createProduct('Kettle', categoryB);

    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/products?categoryId=${categoryA}`,
      headers,
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(2);
    expect(body.data.map((product: { id: string }) => product.id).sort()).toEqual([a1, a2].sort());
    expect(body.data.every((product: { categoryId: string }) => product.categoryId === categoryA)).toBe(
      true,
    );
    expect(body.pagination.total).toBe(2);
  });

  it('AC-2: creating a product with a categoryId that names no category is refused with 422 REFERENCE_NOT_FOUND and the product list stays the same', async () => {
    await createProduct('Trowel');
    const before = await app.inject({ method: 'GET', url: '/api/v1/products', headers });
    const missingCategoryId = randomUUID();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: {
        name: 'Orphan',
        price: { amount: 500, currency: 'GBP' },
        categoryId: missingCategoryId,
      },
    });
    expect(response.statusCode).toBe(422);
    const error = response.json().error;
    expect(error.code).toBe('REFERENCE_NOT_FOUND');
    expect(error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'categoryId' })]),
    );

    const after = await app.inject({ method: 'GET', url: '/api/v1/products', headers });
    expect(after.json()).toEqual(before.json());
  });

  it('AC-3: patching a product in category A with categoryId null returns 200 and the product has no categoryId', async () => {
    const categoryA = await createCategory('category-a');
    const productId = await createProduct('Trowel', categoryA);

    const response = await app.inject({
      method: 'PATCH',
      url: `/api/v1/products/${productId}`,
      headers,
      payload: { categoryId: null },
    });
    expect(response.statusCode).toBe(200);
    const product = response.json();
    expect(product.id).toBe(productId);
    expect(product).not.toHaveProperty('categoryId');
  });
});
