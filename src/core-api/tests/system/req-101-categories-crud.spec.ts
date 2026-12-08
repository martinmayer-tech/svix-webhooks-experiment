import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  authHeaders,
  createCategory,
  expectContract,
  newCategoryBody,
  type Category,
  type ErrorBody,
} from './support.js';

const CATEGORIES = '/api/v1/categories';
const CATEGORY = '/api/v1/categories/{id}';

test.describe('req-001-categories-crud: create, read, update, list, and delete categories', () => {
  test('AC-1: create, read, patch, and delete a category, then a get returns 404', async ({
    request,
  }) => {
    const body = newCategoryBody('lifecycle');

    const created = await request.post(CATEGORIES, { headers: authHeaders(), data: body });
    expect(created.status()).toBe(201);
    const category = (await expectContract('POST', CATEGORIES, created)) as Category;
    expect(category).toMatchObject(body);
    expect(category.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);

    const read = await request.get(`${CATEGORIES}/${category.id}`, { headers: authHeaders() });
    expect(read.status()).toBe(200);
    expect(await expectContract('GET', CATEGORY, read)).toEqual(category);

    const name = `renamed ${randomUUID()}`;
    const patched = await request.patch(`${CATEGORIES}/${category.id}`, {
      headers: authHeaders(),
      data: { name },
    });
    expect(patched.status()).toBe(200);
    const updated = (await expectContract('PATCH', CATEGORY, patched)) as Category;
    expect(updated.name).toBe(name);
    expect(updated.slug).toBe(category.slug);
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(category.updatedAt));

    const deleted = await request.delete(`${CATEGORIES}/${category.id}`, {
      headers: authHeaders(),
    });
    expect(deleted.status()).toBe(204);
    expect(await deleted.text()).toBe('');

    const gone = await request.get(`${CATEGORIES}/${category.id}`, { headers: authHeaders() });
    expect(gone.status()).toBe(404);
    const error = (await expectContract('GET', CATEGORY, gone)) as ErrorBody;
    expect(error.error.code).toBe('NOT_FOUND');
  });

  test('AC-3: a second category with the same slug returns 409 CONFLICT', async ({ request }) => {
    const first = await createCategory(request);

    const duplicate = await request.post(CATEGORIES, {
      headers: authHeaders(),
      data: { ...newCategoryBody('other'), slug: first.slug },
    });
    expect(duplicate.status()).toBe(409);
    const error = (await expectContract('POST', CATEGORIES, duplicate)) as ErrorBody;
    expect(error.error.code).toBe('CONFLICT');
  });
});
