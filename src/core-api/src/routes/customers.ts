import type { FastifyInstance } from 'fastify';
import type { CustomerCreate, CustomerStore, CustomerUpdate } from '../customers.js';
import { newEvent, type EventSink } from '../events/sink.js';
import type { OrderStore } from '../orders.js';
import { laterThan } from '../store.js';
import { conflict, notFound, pageBody, toRoute, type IdParams, type PageQuery, type SchemaFor } from './common.js';

const CUSTOMERS = '/api/v1/customers';
const CUSTOMER = '/api/v1/customers/{id}';

export interface CustomerRouteDeps {
  customers: CustomerStore;
  orders: OrderStore;
  events: EventSink;
  schemaFor: SchemaFor;
}

const emailTaken = () => conflict('A customer with this email already exists.');

/** Registers the customer routes. A customer with orders cannot be deleted. */
export function registerCustomerRoutes(
  app: FastifyInstance,
  { customers, orders, events, schemaFor }: CustomerRouteDeps,
): void {
  app.get<{ Querystring: PageQuery }>(CUSTOMERS, { schema: schemaFor('GET', CUSTOMERS) }, (request) => {
    const query = request.query;
    return pageBody(customers.list(query), query);
  });

  app.post<{ Body: CustomerCreate }>(CUSTOMERS, { schema: schemaFor('POST', CUSTOMERS) }, (request, reply) => {
    if (customers.byEmail(request.body.email)) {
      return reply.code(409).send(emailTaken());
    }
    const customer = customers.create(request.body);
    events.enqueue(newEvent('customer.created', customer, customer.createdAt));
    return reply.code(201).send(customer);
  });

  app.get<{ Params: IdParams }>(toRoute(CUSTOMER), { schema: schemaFor('GET', CUSTOMER) }, (request, reply) => {
    const customer = customers.get(request.params.id);
    return customer ?? reply.code(404).send(notFound('customer'));
  });

  app.patch<{ Params: IdParams; Body: CustomerUpdate }>(
    toRoute(CUSTOMER),
    { schema: schemaFor('PATCH', CUSTOMER) },
    (request, reply) => {
      const { id } = request.params;
      const { email } = request.body;
      if (!customers.get(id)) {
        return reply.code(404).send(notFound('customer'));
      }
      if (email !== undefined) {
        const holder = customers.byEmail(email);
        if (holder && holder.id !== id) {
          return reply.code(409).send(emailTaken());
        }
      }
      const customer = customers.update(id, request.body);
      if (!customer) {
        return reply.code(404).send(notFound('customer'));
      }
      events.enqueue(newEvent('customer.updated', customer, customer.updatedAt));
      return customer;
    },
  );

  app.delete<{ Params: IdParams }>(
    toRoute(CUSTOMER),
    { schema: schemaFor('DELETE', CUSTOMER) },
    (request, reply) => {
      const { id } = request.params;
      const current = customers.get(id);
      if (!current) {
        return reply.code(404).send(notFound('customer'));
      }
      if (orders.list({ limit: 1, offset: 0, customerId: id }).total > 0) {
        return reply.code(409).send(conflict('The customer still has orders.'));
      }
      customers.delete(id);
      const deletedAt = laterThan(current.updatedAt);
      events.enqueue(newEvent('customer.deleted', { id }, deletedAt));
      return reply.code(204).send();
    },
  );
}
