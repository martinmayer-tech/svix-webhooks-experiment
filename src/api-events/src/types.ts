// These shapes mirror `components/schemas` in `src/core-api/openapi.yaml`.

/** The 11 event types, in roadmap order. */
export const EVENT_TYPES = [
  'product.created',
  'product.updated',
  'product.deleted',
  'category.created',
  'category.updated',
  'category.deleted',
  'customer.created',
  'customer.updated',
  'customer.deleted',
  'order.created',
  'order.status-changed',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

/** An amount in minor units, such as pence. */
export interface Money {
  amount: number;
  currency: string;
}

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';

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

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderLine {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: Money;
  lineTotal: Money;
}

export interface Order {
  id: string;
  customerId: string;
  status: OrderStatus;
  lines: OrderLine[];
  total: Money;
  createdAt: string;
  updatedAt: string;
}

/** The data of a `*.deleted` event. */
export interface DeletedData {
  id: string;
}

/** The data of an `order.status-changed` event. */
export interface OrderStatusChangedData {
  order: Order;
  previousStatus: OrderStatus;
  status: OrderStatus;
}

/** The `Detail` fields every event shares. */
export interface EventEnvelope {
  id: string;
  type: EventType;
  occurredAt: string;
  data: unknown;
}

export interface ProductCreatedEvent extends EventEnvelope {
  type: 'product.created';
  data: Product;
}

export interface ProductUpdatedEvent extends EventEnvelope {
  type: 'product.updated';
  data: Product;
}

export interface ProductDeletedEvent extends EventEnvelope {
  type: 'product.deleted';
  data: DeletedData;
}

export interface CategoryCreatedEvent extends EventEnvelope {
  type: 'category.created';
  data: Category;
}

export interface CategoryUpdatedEvent extends EventEnvelope {
  type: 'category.updated';
  data: Category;
}

export interface CategoryDeletedEvent extends EventEnvelope {
  type: 'category.deleted';
  data: DeletedData;
}

export interface CustomerCreatedEvent extends EventEnvelope {
  type: 'customer.created';
  data: Customer;
}

export interface CustomerUpdatedEvent extends EventEnvelope {
  type: 'customer.updated';
  data: Customer;
}

export interface CustomerDeletedEvent extends EventEnvelope {
  type: 'customer.deleted';
  data: DeletedData;
}

export interface OrderCreatedEvent extends EventEnvelope {
  type: 'order.created';
  data: Order;
}

export interface OrderStatusChangedEvent extends EventEnvelope {
  type: 'order.status-changed';
  data: OrderStatusChangedData;
}

export type ApiEvent =
  | ProductCreatedEvent
  | ProductUpdatedEvent
  | ProductDeletedEvent
  | CategoryCreatedEvent
  | CategoryUpdatedEvent
  | CategoryDeletedEvent
  | CustomerCreatedEvent
  | CustomerUpdatedEvent
  | CustomerDeletedEvent
  | OrderCreatedEvent
  | OrderStatusChangedEvent;
