import { randomUUID } from 'node:crypto';

export interface Money {
  amount: number;
  currency: string;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  sku?: string;
  price: Money;
  categoryId?: string;
  createdAt: string;
  updatedAt: string;
}

export type ProductCreate = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;
/** A `categoryId` of null removes the link to the category. */
export type ProductUpdate = Partial<Omit<ProductCreate, 'categoryId'>> & { categoryId?: string | null };

export interface ListOptions {
  limit: number;
  offset: number;
  categoryId?: string;
}

export interface Page<T> {
  items: T[];
  total: number;
}

export type ProductPage = Page<Product>;

export interface ProductStore {
  create(input: ProductCreate): Product;
  get(id: string): Product | undefined;
  list(options: ListOptions): ProductPage;
  update(id: string, changes: ProductUpdate): Product | undefined;
  delete(id: string): boolean;
}

/** Orders records by creation time, then by id. */
export function byCreatedAtThenId(a: { id: string; createdAt: string }, b: { id: string; createdAt: string }): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** The current time, or one millisecond after `previous` when the clock has not moved past it. */
export function laterThan(previous: string): string {
  return new Date(Math.max(Date.now(), Date.parse(previous) + 1)).toISOString();
}

export function createInMemoryStore(): ProductStore {
  const products = new Map<string, Product>();

  return {
    create(input) {
      const now = new Date().toISOString();
      const product: Product = { ...input, id: randomUUID(), createdAt: now, updatedAt: now };
      products.set(product.id, product);
      return product;
    },
    get: (id) => products.get(id),
    list({ limit, offset, categoryId }) {
      const matching = [...products.values()]
        .filter((product) => categoryId === undefined || product.categoryId === categoryId)
        .sort(byCreatedAtThenId);
      return { items: matching.slice(offset, offset + limit), total: matching.length };
    },
    update(id, changes) {
      const current = products.get(id);
      if (!current) {
        return undefined;
      }
      const { categoryId, ...fields } = changes;
      const updated: Product = { ...current, ...fields, updatedAt: laterThan(current.updatedAt) };
      if (categoryId === null) {
        delete updated.categoryId;
      } else if (categoryId !== undefined) {
        updated.categoryId = categoryId;
      }
      products.set(id, updated);
      return updated;
    },
    delete: (id) => products.delete(id),
  };
}
