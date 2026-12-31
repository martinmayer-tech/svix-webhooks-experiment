// REGRESSION-CANDIDATE: covers the separation of two partners across the whole chain, tagged for human review
import { randomBytes } from 'node:crypto';
import { isOwnedEventType } from '@svix-webhooks-experiment/api-events';
import { expect, test } from '@playwright/test';
import {
  EndToEndStack,
  bearerHeader,
  callJson,
  coreApiUrl,
  localUrl,
  portalUrl,
  required,
  waitFor,
  type StackPartner,
} from './support.js';

const FLOW_WAIT_MS = 30_000;
const PORT_OF_PARTNER = [3810, 3811];
const OWNED_TYPES = ['customer.created', 'customer.updated', 'order.created', 'order.status-changed'];

interface StoredEvent {
  eventType: string;
  data: Record<string, unknown>;
}

test.describe.configure({ mode: 'serial' });

test.describe('req-2206-two-partners: two partners share the system and no customer or order', () => {
  const stack = new EndToEndStack();
  const readToken = randomBytes(32).toString('base64url');
  let productId = '';

  const api = async <T>(key: string, method: string, path: string, status: number, body?: unknown): Promise<T> => {
    const reply = await callJson<T>(coreApiUrl(`/api/v1/${path}`), {
      method,
      headers: { 'x-api-key': key },
      ...(body === undefined ? {} : { body }),
    });
    expect(reply.status, `${method} ${path}`).toBe(status);
    return reply.body;
  };

  const createProduct = (name: string) =>
    api<{ id: string }>(required('E2E_TEST_CORE_API_KEY'), 'POST', 'products', 201, { name, price: { amount: 100, currency: 'GBP' } });

  const received = async (port: number) => {
    const reply = await callJson<{ data: StoredEvent[] }>(`${localUrl(port)}/v1/events?limit=100`, { headers: bearerHeader(readToken) });
    expect(reply.status).toBe(200);
    return reply.body.data;
  };

  /** Registers an endpoint for the partner and starts a receiver with its signing secret. */
  const startReceiver = async (partner: StackPartner, port: number) => {
    const headers = bearerHeader(partner.token);
    const endpoint = await callJson<{ id: string }>(portalUrl('/v1/endpoints'), {
      method: 'POST',
      headers,
      body: { url: `${localUrl(port)}/webhooks`, auth: { type: 'none' } },
    });
    expect(endpoint.status).toBe(201);
    const secret = await callJson<{ key: string }>(portalUrl(`/v1/endpoints/${endpoint.body.id}/secret`), { headers });
    await stack.startService('partner-receiver', port, {
      RECEIVER_SIGNING_SECRET: secret.body.key,
      RECEIVER_AUTH_TYPE: 'none',
      RECEIVER_READ_TOKEN: readToken,
    });
  };

  test.beforeAll(async () => {
    test.setTimeout(120_000);
    await stack.startCore(2);
    await Promise.all(stack.partners.map((partner, index) => startReceiver(partner, PORT_OF_PARTNER[index] ?? 0)));
  });
  test.afterAll(() => stack.stop());

  test('AC-2: both partners get a catalogue event', async () => {
    productId = (await createProduct('Shared product')).id;
    for (const port of PORT_OF_PARTNER) {
      await waitFor(async () => (await received(port)).some((event) => event.data['id'] === productId), FLOW_WAIT_MS, `receiver ${port} gets the product`);
    }
  });

  test('AC-1: each partner gets its own four events and none of the other partner', async () => {
    for (const { id, apiKey } of stack.partners) {
      const customer = await api<{ id: string }>(apiKey, 'POST', 'customers', 201, { name: `Buyer of ${id}`, email: 'buyer@example.test' });
      await api(apiKey, 'PATCH', `customers/${customer.id}`, 200, { phone: '+441234567890' });
      const order = await api<{ id: string }>(apiKey, 'POST', 'orders', 201, { customerId: customer.id, lines: [{ productId, quantity: 1 }] });
      await api(apiKey, 'PATCH', `orders/${order.id}/status`, 200, { status: 'paid' });
    }
    // This product is the last write. Once both receivers hold it, each owned event had its chance to arrive.
    const last = (await createProduct('Last product')).id;
    for (const port of PORT_OF_PARTNER) {
      await waitFor(
        async () => {
          const events = await received(port);
          return events.some((event) => event.data['id'] === last) && events.length >= OWNED_TYPES.length + 2;
        },
        FLOW_WAIT_MS,
        `receiver ${port} gets its events`,
      );
    }
    for (const [index, { id }] of stack.partners.entries()) {
      const events = await received(PORT_OF_PARTNER[index] ?? 0);
      const owned = events.filter((event) => isOwnedEventType(event.eventType));
      expect(owned.map((event) => event.eventType).sort(), id).toEqual(OWNED_TYPES);
      expect(events).toHaveLength(OWNED_TYPES.length + 2);
      const others = stack.partners.filter((partner) => partner.id !== id);
      for (const other of others) expect(JSON.stringify(events)).not.toContain(other.id);
      for (const event of owned) expect(JSON.stringify(event.data)).toContain(id);
    }
  });
});
