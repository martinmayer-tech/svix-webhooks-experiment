import { randomUUID } from 'node:crypto';
import { createOwnedRecords } from './owned-records.js';
import { byCreatedAtThenId, laterThan, type ListOptions, type Money, type Page } from './store.js';

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderLine {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: Money;
  lineTotal: Money;
}

export interface Order {
  id: string;
  /** The partner of the customer, copied when the order is placed (ADR-0053). */
  partnerId: string;
  customerId: string;
  status: OrderStatus;
  lines: OrderLine[];
  total: Money;
  createdAt: string;
  updatedAt: string;
}

export type OrderDraft = Omit<Order, 'id' | 'status' | 'createdAt' | 'updatedAt'>;

export interface OrderListOptions extends ListOptions {
  customerId?: string;
  /** Keeps the orders of one partner. Absent, the page covers every partner. */
  partnerId?: string | undefined;
}

export interface OrderStore {
  /** Stores a new order in status pending. */
  create(draft: OrderDraft): Order;
  get(id: string): Order | undefined;
  /** How many orders this partner has. */
  count(partnerId: string): number;
  list(options: OrderListOptions): Page<Order>;
  setStatus(id: string, status: OrderStatus): Order | undefined;
}

/** The status moves that ADR-0007 allows. Any other move is refused. */
const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export function canMove(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function createInMemoryOrderStore(): OrderStore {
  const orders = createOwnedRecords<Order>();

  return {
    create(draft) {
      const now = new Date().toISOString();
      const order: Order = { ...draft, id: randomUUID(), status: 'pending', createdAt: now, updatedAt: now };
      orders.set(order);
      return order;
    },
    get: (id) => orders.get(id),
    count: (partnerId) => orders.count(partnerId),
    list({ limit, offset, customerId, partnerId }) {
      const matching = orders
        .of(partnerId)
        .filter((order) => customerId === undefined || order.customerId === customerId)
        .sort(byCreatedAtThenId);
      return { items: matching.slice(offset, offset + limit), total: matching.length };
    },
    setStatus(id, status) {
      const current = orders.get(id);
      if (!current) {
        return undefined;
      }
      const updated: Order = { ...current, status, updatedAt: laterThan(current.updatedAt) };
      orders.set(updated);
      return updated;
    },
  };
}
