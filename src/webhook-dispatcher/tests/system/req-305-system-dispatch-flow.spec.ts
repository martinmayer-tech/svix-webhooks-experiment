import { EVENT_TYPES, isOwnedEventType } from '@svix-webhooks-experiment/api-events';
import { expect, test } from '@playwright/test';
import {
  categoryCreated,
  coreApi,
  createSvixApp,
  enqueueBody,
  eventBridgeBody,
  p95,
  pollUntil,
  queueDepth,
  svixEventTypes,
  svixMessages,
  type SvixMessage,
} from './support.js';

// REGRESSION-CANDIDATE: covers core-api writes reaching Svix as one message per partner application, tagged for human review

const ARRIVAL_LIMIT_MS = 15_000;
const DELAY_LIMIT_MS = 2000;
const DELAY_EVENTS = 50;

/** The id of the resource an event is about. Order status events carry the order under `data.order`. */
function resourceId(message: SvixMessage): string | undefined {
  const data = message.payload.data;
  const order = data['order'] as { id?: string } | undefined;
  return order?.id ?? (data['id'] as string | undefined);
}

test.describe('req-305-system-dispatch-flow: core-api events reach a real Svix server', () => {
  test('AC-1: all 11 event types exist in Svix, each with a schema', async ({ request }) => {
    const types = await svixEventTypes(request);
    const byName = new Map(types.map((type) => [type.name, type]));
    for (const name of EVENT_TYPES) {
      const type = byName.get(name);
      expect(type, name).toBeDefined();
      expect(type?.schemas?.['1'], `${name} schema`).toBeTruthy();
    }
  });

  test('AC-2: the 11 writes give the owner one message per type, the other partner the catalogue types, and a repeat adds none', async ({
    request,
  }) => {
    const apps = [await createSvixApp(request, 'partner-a'), await createSvixApp(request, 'partner-b')];

    const [owner] = apps;
    // A customer with an order cannot be deleted, so the delete targets a second customer.
    const category = (await coreApi(request, 'post', '/api/v1/categories', 201, {
      name: 'Dispatch tea',
      slug: `dispatch-tea-${Date.now()}`,
    }))!;
    await coreApi(request, 'patch', `/api/v1/categories/${category['id'] as string}`, 200, { description: 'Updated.' });
    const product = (await coreApi(request, 'post', '/api/v1/products', 201, {
      name: 'Dispatch teapot',
      price: { amount: 2500, currency: 'GBP' },
      categoryId: category['id'],
    }))!;
    await coreApi(request, 'patch', `/api/v1/products/${product['id'] as string}`, 200, { description: 'Updated.' });
    const customer = (await coreApi(request, 'post', '/api/v1/customers', 201, {
      partnerId: owner,
      name: 'Dispatch Partner',
      email: `dispatch-${Date.now()}@example.test`,
    }))!;
    await coreApi(request, 'patch', `/api/v1/customers/${customer['id'] as string}`, 200, { phone: '+441234567890' });
    const order = (await coreApi(request, 'post', '/api/v1/orders', 201, {
      customerId: customer['id'],
      lines: [{ productId: product['id'], quantity: 2 }],
    }))!;
    await coreApi(request, 'patch', `/api/v1/orders/${order['id'] as string}/status`, 200, { status: 'paid' });
    const spare = (await coreApi(request, 'post', '/api/v1/customers', 201, {
      partnerId: owner,
      name: 'Spare Partner',
      email: `spare-${Date.now()}@example.test`,
    }))!;
    await coreApi(request, 'delete', `/api/v1/customers/${spare['id'] as string}`, 204);
    const spareProduct = (await coreApi(request, 'post', '/api/v1/products', 201, {
      name: 'Spare teapot',
      price: { amount: 100, currency: 'GBP' },
    }))!;
    await coreApi(request, 'delete', `/api/v1/products/${spareProduct['id'] as string}`, 204);
    const spareCategory = (await coreApi(request, 'post', '/api/v1/categories', 201, {
      name: 'Spare',
      slug: `spare-${Date.now()}`,
    }))!;
    await coreApi(request, 'delete', `/api/v1/categories/${spareCategory['id'] as string}`, 204);

    const ids = new Set(
      [category, product, customer, order, spare, spareProduct, spareCategory].map((resource) => resource['id'] as string),
    );
    const ours = (messages: SvixMessage[]) => messages.filter((message) => ids.has(resourceId(message) ?? ''));
    const catalogueTypes = EVENT_TYPES.filter((type) => !isOwnedEventType(type));

    // The owner waits first. Its last owned event then shows that the other partner had its chance.
    for (const appId of apps) {
      const expectedTypes = appId === owner ? EVENT_TYPES : catalogueTypes;
      const messages = await pollUntil(
        async () => ours(await svixMessages(request, appId)),
        (found) => new Set(found.map((message) => message.eventType)).size >= expectedTypes.length,
        ARRIVAL_LIMIT_MS,
      );
      expect(new Set(messages.map((message) => message.eventType)), appId).toEqual(new Set(expectedTypes));
      for (const message of messages) {
        expect(message.eventId, message.eventType).toBe(message.payload.id);
      }
    }

    // Send one event again through the queue, as SQS does after a lost delete.
    const [firstApp] = apps;
    const before = ours(await svixMessages(request, firstApp!));
    const repeat = before.find((message) => message.eventType === 'order.created')!;
    await enqueueBody(request, eventBridgeBody({ ...repeat.payload, occurredAt: new Date().toISOString() }));
    const drained = await pollUntil(() => queueDepth(request), (depth) => depth === 0, ARRIVAL_LIMIT_MS);
    expect(drained).toBe(0);
    const after = ours(await svixMessages(request, firstApp!));
    expect(after.filter((message) => message.eventId === repeat.eventId)).toHaveLength(1);
    expect(after).toHaveLength(before.length);
  });

  test('AC-3: the p95 delay from enqueue to Svix message is under 2 s over 50 events', async ({ request }) => {
    const appId = await createSvixApp(request, 'partner-delay');
    const enqueuedAt = new Map<string, number>();
    for (let index = 0; index < DELAY_EVENTS; index += 1) {
      const detail = categoryCreated();
      enqueuedAt.set(detail.id, await enqueueBody(request, eventBridgeBody(detail)));
    }

    const ours = (messages: SvixMessage[]) => messages.filter((message) => enqueuedAt.has(message.eventId ?? ''));
    const messages = await pollUntil(
      async () => ours(await svixMessages(request, appId)),
      (found) => found.length === DELAY_EVENTS,
      ARRIVAL_LIMIT_MS,
    );
    expect(messages).toHaveLength(DELAY_EVENTS);

    const delays = messages.map((message) => Date.parse(message.timestamp) - enqueuedAt.get(message.eventId!)!);
    const delayP95 = p95(delays);
    console.log(`dispatch delay p95: ${delayP95} ms over ${delays.length} events`);
    expect(delayP95).toBeLessThan(DELAY_LIMIT_MS);
  });
});
