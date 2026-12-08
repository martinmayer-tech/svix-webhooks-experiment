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
  createdAt: string;
  updatedAt: string;
}

export type ProductCreate = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;
export type ProductUpdate = Partial<ProductCreate>;

export interface ListOptions {
  limit: number;
  offset: number;
}

export interface ProductPage {
  items: Product[];
  total: number;
}

export interface ProductStore {
  create(input: ProductCreate): Product;
  get(id: string): Product | undefined;
  list(options: ListOptions): ProductPage;
  update(id: string, changes: ProductUpdate): Product | undefined;
  delete(id: string): boolean;
}

function byCreatedAtThenId(a: Product, b: Product): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** The current time, or one millisecond after `previous` when the clock has not moved past it. */
function laterThan(previous: string): string {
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
    list({ limit, offset }) {
      const sorted = [...products.values()].sort(byCreatedAtThenId);
      return { items: sorted.slice(offset, offset + limit), total: sorted.length };
    },
    update(id, changes) {
      const current = products.get(id);
      if (!current) {
        return undefined;
      }
      const updated: Product = { ...current, ...changes, updatedAt: laterThan(current.updatedAt) };
      products.set(id, updated);
      return updated;
    },
    delete: (id) => products.delete(id),
  };
}
