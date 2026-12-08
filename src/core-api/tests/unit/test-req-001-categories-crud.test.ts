import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

describe('req-001-categories-crud: create, read, update, list, and delete categories', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  const garden = { name: 'Garden', slug: 'garden', description: 'Outdoor goods' };
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
  });

  afterEach(async () => {
    await app?.close();
  });

  it('AC-1: a category is created, read, patched, deleted, and then 404 on a later get', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/categories',
      headers,
      payload: garden,
    });
    expect(created.statusCode).toBe(201);
    const category = created.json();
    expect(category.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(Number.isNaN(Date.parse(category.createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(category.updatedAt))).toBe(false);
    expect(category).toMatchObject(garden);

    const read = await app.inject({
      method: 'GET',
      url: `/api/v1/categories/${category.id}`,
      headers,
    });
    expect(read.statusCode).toBe(200);
    expect(read.json()).toEqual(category);

    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/v1/categories/${category.id}`,
      headers,
      payload: { name: 'Garden tools' },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json()).toMatchObject({ id: category.id, name: 'Garden tools', slug: 'garden' });

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/api/v1/categories/${category.id}`,
      headers,
    });
    expect(deleted.statusCode).toBe(204);
    expect(deleted.body).toBe('');

    const gone = await app.inject({
      method: 'GET',
      url: `/api/v1/categories/${category.id}`,
      headers,
    });
    expect(gone.statusCode).toBe(404);
    expect(gone.json().error.code).toBe('NOT_FOUND');
  });

  it('AC-2: listing three stored categories with limit=2 returns a page of 2, total 3, and next 2', async () => {
    for (const slug of ['garden', 'kitchen', 'tools']) {
      const created = await app.inject({
        method: 'POST',
        url: '/api/v1/categories',
        headers,
        payload: { name: slug, slug },
      });
      expect(created.statusCode).toBe(201);
    }

    const page = await app.inject({
      method: 'GET',
      url: '/api/v1/categories?limit=2',
      headers,
    });
    expect(page.statusCode).toBe(200);
    const body = page.json();
    expect(body.data).toHaveLength(2);
    expect(body.pagination).toMatchObject({ total: 3, limit: 2, offset: 0, next: 2 });
  });

  it('AC-3: a second category with slug garden is refused with 409 CONFLICT', async () => {
    const first = await app.inject({
      method: 'POST',
      url: '/api/v1/categories',
      headers,
      payload: garden,
    });
    expect(first.statusCode).toBe(201);

    const duplicate = await app.inject({
      method: 'POST',
      url: '/api/v1/categories',
      headers,
      payload: { name: 'Garden again', slug: 'garden' },
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error.code).toBe('CONFLICT');
  });
});
