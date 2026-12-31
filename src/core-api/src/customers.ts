import { randomUUID } from 'node:crypto';
import { createOwnedRecords } from './owned-records.js';
import { byCreatedAtThenId, laterThan, type ListOptions, type Page } from './store.js';

export interface Customer {
  id: string;
  /** The partner that owns the customer. No update changes it (ADR-0053). */
  partnerId: string;
  name: string;
  email: string;
  phone?: string;
  createdAt: string;
  updatedAt: string;
}

export type CustomerCreate = Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>;
export type CustomerUpdate = Partial<Omit<CustomerCreate, 'partnerId'>>;

export interface CustomerListOptions extends ListOptions {
  /** Keeps the customers of one partner. Absent, the page covers every partner. */
  partnerId?: string | undefined;
}

export interface CustomerStore {
  create(input: CustomerCreate): Customer;
  get(id: string): Customer | undefined;
  /** Finds the customer of this partner whose email matches, ignoring case. */
  byEmail(partnerId: string, email: string): Customer | undefined;
  /** How many customers this partner has. */
  count(partnerId: string): number;
  list(options: CustomerListOptions): Page<Customer>;
  update(id: string, changes: CustomerUpdate): Customer | undefined;
  delete(id: string): boolean;
}

export function createInMemoryCustomerStore(): CustomerStore {
  const customers = createOwnedRecords<Customer>();

  return {
    create(input) {
      const now = new Date().toISOString();
      const customer: Customer = { ...input, id: randomUUID(), createdAt: now, updatedAt: now };
      customers.set(customer);
      return customer;
    },
    get: (id) => customers.get(id),
    byEmail(partnerId, email) {
      const wanted = email.toLowerCase();
      return customers.of(partnerId).find((customer) => customer.email.toLowerCase() === wanted);
    },
    count: (partnerId) => customers.count(partnerId),
    list({ limit, offset, partnerId }) {
      const sorted = customers.of(partnerId).sort(byCreatedAtThenId);
      return { items: sorted.slice(offset, offset + limit), total: sorted.length };
    },
    update(id, changes) {
      const current = customers.get(id);
      if (!current) {
        return undefined;
      }
      const updated: Customer = { ...current, ...changes, updatedAt: laterThan(current.updatedAt) };
      customers.set(updated);
      return updated;
    },
    delete: (id) => customers.delete(id),
  };
}
