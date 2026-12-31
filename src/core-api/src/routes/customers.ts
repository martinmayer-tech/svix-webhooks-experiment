import type { FastifyInstance } from 'fastify';
import type { CustomerCreate, CustomerStore, CustomerUpdate } from '../customers.js';
import { newOwnedEvent, type EventSink } from '../events/sink.js';
import { partnerScope, visible } from '../keys.js';
import type { OrderStore } from '../orders.js';
import { laterThan } from '../store.js';
import {
  atLimit,
  conflict,
  invalidField,
  notFound,
  pageBody,
  toRoute,
  type IdParams,
  type PageQuery,
  type SchemaFor,
} from './common.js';

const CUSTOMERS = '/api/v1/customers';
const CUSTOMER = '/api/v1/customers/{id}';

export interface CustomerRouteDeps {
  customers: CustomerStore;
  orders: OrderStore;
  events: EventSink;
  partnerRecordLimit: number;
  schemaFor: SchemaFor;
}

/** The contract leaves `partnerId` optional, because a partner key names the partner on its own. */
type CustomerCreateBody = Omit<CustomerCreate, 'partnerId'> & { partnerId?: string };

const emailTaken = () => conflict('A customer with this email already exists.');

/** Registers the customer routes. A customer with orders cannot be deleted. */
export function registerCustomerRoutes(
  app: FastifyInstance,
  { customers, orders, events, partnerRecordLimit, schemaFor }: CustomerRouteDeps,
): void {
  app.get<{ Querystring: PageQuery }>(CUSTOMERS, { schema: schemaFor('GET', CUSTOMERS) }, (request) => {
    const query = request.query;
    return pageBody(customers.list({ ...query, partnerId: partnerScope(request) }), query);
  });

  app.post<{ Body: CustomerCreateBody }>(CUSTOMERS, { schema: schemaFor('POST', CUSTOMERS) }, (request, reply) => {
    const scope = partnerScope(request);
    const { partnerId = scope } = request.body;
    if (partnerId === undefined) {
      return reply.code(400).send(invalidField('partnerId', 'An operator key must name the partner.'));
    }
    if (scope !== undefined && partnerId !== scope) {
      return reply.code(400).send(invalidField('partnerId', 'A partner key can name its own partner only.'));
    }
    if (customers.byEmail(partnerId, request.body.email)) {
      return reply.code(409).send(emailTaken());
    }
    if (customers.count(partnerId) >= partnerRecordLimit) {
      return reply.code(409).send(atLimit(partnerRecordLimit, 'customers'));
    }
    const customer = customers.create({ ...request.body, partnerId });
    events.enqueue(newOwnedEvent('customer.created', customer.partnerId, customer, customer.createdAt));
    return reply.code(201).send(customer);
  });

  app.get<{ Params: IdParams }>(toRoute(CUSTOMER), { schema: schemaFor('GET', CUSTOMER) }, (request, reply) => {
    const customer = visible(request, customers.get(request.params.id));
    return customer ?? reply.code(404).send(notFound('customer'));
  });

  app.patch<{ Params: IdParams; Body: CustomerUpdate }>(
    toRoute(CUSTOMER),
    { schema: schemaFor('PATCH', CUSTOMER) },
    (request, reply) => {
      const { id } = request.params;
      const { email } = request.body;
      const current = visible(request, customers.get(id));
      if (!current) {
        return reply.code(404).send(notFound('customer'));
      }
      if (email !== undefined) {
        const holder = customers.byEmail(current.partnerId, email);
        if (holder && holder.id !== id) {
          return reply.code(409).send(emailTaken());
        }
      }
      const customer = customers.update(id, request.body);
      if (!customer) {
        return reply.code(404).send(notFound('customer'));
      }
      events.enqueue(newOwnedEvent('customer.updated', customer.partnerId, customer, customer.updatedAt));
      return customer;
    },
  );

  app.delete<{ Params: IdParams }>(
    toRoute(CUSTOMER),
    { schema: schemaFor('DELETE', CUSTOMER) },
    (request, reply) => {
      const { id } = request.params;
      const current = visible(request, customers.get(id));
      if (!current) {
        return reply.code(404).send(notFound('customer'));
      }
      if (orders.list({ limit: 1, offset: 0, customerId: id }).total > 0) {
        return reply.code(409).send(conflict('The customer still has orders.'));
      }
      customers.delete(id);
      const deletedAt = laterThan(current.updatedAt);
      events.enqueue(newOwnedEvent('customer.deleted', current.partnerId, { id }, deletedAt));
      return reply.code(204).send();
    },
  );
}
