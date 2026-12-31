import type { FastifyInstance } from 'fastify';
import type { CustomerStore } from '../customers.js';
import { errorEnvelope, type ErrorDetail } from '../errors.js';
import { newOwnedEvent, type EventSink } from '../events/sink.js';
import { partnerScope, visible } from '../keys.js';
import { canMove, type OrderLine, type OrderStatus, type OrderStore } from '../orders.js';
import type { Product, ProductStore } from '../store.js';
import {
  atLimit,
  missingReference,
  notFound,
  pageBody,
  toRoute,
  type IdParams,
  type PageQuery,
  type SchemaFor,
} from './common.js';

const ORDERS = '/api/v1/orders';
const ORDER = '/api/v1/orders/{id}';
const ORDER_STATUS = '/api/v1/orders/{id}/status';

interface OrderQuery extends PageQuery {
  customerId?: string;
}

interface OrderLineBody {
  productId: string;
  quantity: number;
}

interface OrderCreateBody {
  customerId: string;
  lines: OrderLineBody[];
}

interface PricedLine {
  line: OrderLineBody;
  product: Product;
}

export interface OrderRouteDeps {
  orders: OrderStore;
  customers: CustomerStore;
  products: ProductStore;
  events: EventSink;
  partnerRecordLimit: number;
  schemaFor: SchemaFor;
}

/** Copies each product's name and unit price into its order line, the price snapshot. */
function snapshotLines(priced: PricedLine[]): OrderLine[] {
  return priced.map(({ line, product }) => {
    const unitPrice = { amount: product.price.amount, currency: product.price.currency };
    return {
      productId: line.productId,
      name: product.name,
      quantity: line.quantity,
      unitPrice,
      lineTotal: { amount: unitPrice.amount * line.quantity, currency: unitPrice.currency },
    };
  });
}

/** Registers the order routes. An order copies prices, so later product edits leave it unchanged. */
export function registerOrderRoutes(
  app: FastifyInstance,
  { orders, customers, products, events, partnerRecordLimit, schemaFor }: OrderRouteDeps,
): void {
  app.get<{ Querystring: OrderQuery }>(ORDERS, { schema: schemaFor('GET', ORDERS) }, (request) => {
    const query = request.query;
    return pageBody(orders.list({ ...query, partnerId: partnerScope(request) }), query);
  });

  app.post<{ Body: OrderCreateBody }>(ORDERS, { schema: schemaFor('POST', ORDERS) }, (request, reply) => {
    const { customerId, lines } = request.body;

    // Every check runs before the write, and no await sits between them, so a refused order writes nothing.
    const details: ErrorDetail[] = [];
    const customer = visible(request, customers.get(customerId));
    if (!customer) {
      details.push({ field: 'customerId', message: 'No customer has this id.' });
    }
    const priced: PricedLine[] = [];
    lines.forEach((line, index) => {
      const product = products.get(line.productId);
      if (product) {
        priced.push({ line, product });
      } else {
        details.push({ field: `lines.${index}.productId`, message: 'No product has this id.' });
      }
    });
    if (!customer || details.length > 0) {
      return reply.code(422).send(missingReference(details));
    }

    const currencies = new Set(priced.map(({ product }) => product.price.currency));
    if (currencies.size > 1) {
      return reply
        .code(422)
        .send(errorEnvelope('CURRENCY_MISMATCH', 'All lines of an order must share one currency.'));
    }
    const [first] = priced;
    if (!first) {
      return reply.code(422).send(errorEnvelope('VALIDATION_ERROR', 'An order needs at least one line.'));
    }

    const orderLines = snapshotLines(priced);
    const amount = orderLines.reduce((sum, line) => sum + line.lineTotal.amount, 0);
    if (amount > Number.MAX_SAFE_INTEGER) {
      return reply.code(422).send(errorEnvelope('VALIDATION_ERROR', 'The order total is too large.'));
    }

    if (orders.count(customer.partnerId) >= partnerRecordLimit) {
      return reply.code(409).send(atLimit(partnerRecordLimit, 'orders'));
    }
    const order = orders.create({
      partnerId: customer.partnerId,
      customerId,
      lines: orderLines,
      total: { amount, currency: first.product.price.currency },
    });
    events.enqueue(newOwnedEvent('order.created', order.partnerId, order, order.createdAt));
    return reply.code(201).send(order);
  });

  app.get<{ Params: IdParams }>(toRoute(ORDER), { schema: schemaFor('GET', ORDER) }, (request, reply) => {
    const order = visible(request, orders.get(request.params.id));
    return order ?? reply.code(404).send(notFound('order'));
  });

  app.patch<{ Params: IdParams; Body: { status: OrderStatus } }>(
    toRoute(ORDER_STATUS),
    { schema: schemaFor('PATCH', ORDER_STATUS) },
    (request, reply) => {
      const { id } = request.params;
      const { status } = request.body;
      const order = visible(request, orders.get(id));
      if (!order) {
        return reply.code(404).send(notFound('order'));
      }
      if (!canMove(order.status, status)) {
        return reply
          .code(409)
          .send(
            errorEnvelope(
              'INVALID_STATUS_TRANSITION',
              `An order cannot move from ${order.status} to ${status}.`,
            ),
          );
      }
      const previousStatus = order.status;
      const updated = orders.setStatus(id, status);
      if (!updated) {
        return reply.code(404).send(notFound('order'));
      }
      events.enqueue(
        newOwnedEvent(
          'order.status-changed',
          updated.partnerId,
          { order: updated, previousStatus, status },
          updated.updatedAt,
        ),
      );
      return updated;
    },
  );
}
