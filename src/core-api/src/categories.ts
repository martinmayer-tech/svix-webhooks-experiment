import { randomUUID } from 'node:crypto';
import { byCreatedAtThenId, laterThan, type ListOptions, type Page } from './store.js';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export type CategoryCreate = Omit<Category, 'id' | 'createdAt' | 'updatedAt'>;
export type CategoryUpdate = Partial<CategoryCreate>;

export interface CategoryStore {
  create(input: CategoryCreate): Category;
  get(id: string): Category | undefined;
  bySlug(slug: string): Category | undefined;
  list(options: ListOptions): Page<Category>;
  update(id: string, changes: CategoryUpdate): Category | undefined;
  delete(id: string): boolean;
}

export function createInMemoryCategoryStore(): CategoryStore {
  const categories = new Map<string, Category>();

  return {
    create(input) {
      const now = new Date().toISOString();
      const category: Category = { ...input, id: randomUUID(), createdAt: now, updatedAt: now };
      categories.set(category.id, category);
      return category;
    },
    get: (id) => categories.get(id),
    bySlug: (slug) => [...categories.values()].find((category) => category.slug === slug),
    list({ limit, offset }) {
      const sorted = [...categories.values()].sort(byCreatedAtThenId);
      return { items: sorted.slice(offset, offset + limit), total: sorted.length };
    },
    update(id, changes) {
      const current = categories.get(id);
      if (!current) {
        return undefined;
      }
      const updated: Category = { ...current, ...changes, updatedAt: laterThan(current.updatedAt) };
      categories.set(id, updated);
      return updated;
    },
    delete: (id) => categories.delete(id),
  };
}
