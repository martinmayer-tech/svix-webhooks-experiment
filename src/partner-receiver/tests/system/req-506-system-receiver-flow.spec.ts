// REGRESSION-CANDIDATE: covers the Svix to receiver to BFF path end to end, tagged for human review
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  AUTH_OPTIONS,
  ChildService,
  bffUrl,
  createPartner,
  deleteSvixApps,
  deliverSigned,
  ensureEventTypes,
  eventBody,
  getJson,
  p95,
  readHeaders,
  registerEndpoint,
  sendSvixMessage,
  signInHeaders,
  startBff,
  startReceiver,
  waitFor,
  type AuthOption,
  type Partner,
  type ReceiverHandle,
  type StoredEventList,
} from './support.js';

interface WebhookList {
  data: { id: string; resource: string; action: string; subjectId: string }[];
  nextCursor: string | null;
}

interface Summary {
  total: number;
  byEventType: Record<string, number>;
  lastReceivedAt: string | null;
}

test.describe.configure({ mode: 'serial' });

test.describe('req-506-system-receiver-flow: Svix deliveries through four receivers into the BFF', () => {
  const receivers = new Map<AuthOption, ReceiverHandle>();
  const services: ChildService[] = [];
  const createdApps: string[] = [];
  // Every BFF reply body and header block of the run, for the AC-3 scan.
  const bffReplies: string[] = [];
  // Event body values the tests sent. They may show in BFF replies but never in a log line.
  const bodyValues: string[] = [];
  let partner: Partner;
  let bff: ChildService;

  const bffGet = async <T>(path: string): Promise<{ status: number; body: T }> => {
    const reply = await getJson<T>(bffUrl(path), signInHeaders());
    bffReplies.push(reply.raw);
    return reply;
  };

  const receiverEvents = async (handle: ReceiverHandle, query = ''): Promise<StoredEventList> => {
    const reply = await getJson<StoredEventList>(`${handle.url}/v1/events${query}`, readHeaders());
    expect(reply.status).toBe(200);
    return reply.body;
  };

  test.beforeAll(async ({ request }) => {
    test.setTimeout(120_000);
    await ensureEventTypes(request);
    partner = await createPartner(request, `Receiver flow ${randomUUID()}`);
    createdApps.push(partner.id);
    for (const option of AUTH_OPTIONS) {
      const endpoint = await registerEndpoint(request, partner.token, option);
      const handle = await startReceiver(endpoint);
      services.push(handle.service);
      receivers.set(option.type, handle);
    }
    bff = await startBff(receivers.get('bearer')?.url ?? '');
    services.push(bff);
  });

  test.afterAll(async ({ request }) => {
    await Promise.all(services.map((service) => service.stop()));
    await deleteSvixApps(request, createdApps);
  });

  test('AC-1: each receiver keeps each Svix message once, and the BFF lists the three', async ({ request }) => {
    const messages: { svixId: string; body: string }[] = [];
    for (const type of ['product.created', 'customer.created', 'order.status-changed'] as const) {
      const { body, values } = eventBody(type);
      bodyValues.push(...values);
      messages.push({ svixId: await sendSvixMessage(request, partner.id, body), body });
    }
    const ids = messages.map((m) => m.svixId).sort();

    for (const [type, handle] of receivers) {
      await waitFor(async () => (await receiverEvents(handle)).stats.total >= 3, 20_000, `${type} gets 3 events`);
    }

    // A signed repeat of each svix-id straight to each receiver, with its right auth header.
    for (const [type, handle] of receivers) {
      for (const message of messages) {
        const reply = await deliverSigned(handle, message.svixId, message.body);
        expect(reply.status, `${type} repeat`).toBe(204);
      }
    }

    for (const [type, handle] of receivers) {
      const list = await receiverEvents(handle);
      expect(list.stats.total, type).toBe(3);
      expect(list.data.map((e) => e.id).sort(), type).toEqual(ids);
    }

    const webhooks = await bffGet<WebhookList>('/v1/webhooks');
    expect(webhooks.status).toBe(200);
    expect(webhooks.body.data.map((w) => w.id).sort()).toEqual(ids);
    const statusChanged = webhooks.body.data.find((w) => w.resource === 'order');
    expect(statusChanged?.action).toBe('status-changed');

    const summary = await bffGet<Summary>('/v1/summary');
    expect(summary.status).toBe(200);
    expect(summary.body.total).toBe(3);
    expect(summary.body.byEventType).toEqual({
      'product.created': 1,
      'customer.created': 1,
      'order.status-changed': 1,
    });
    expect(summary.body.lastReceivedAt).not.toBeNull();
  });

  test('AC-2: delivery delay p95 from send to stored event is under 2 s over 20 Svix messages', async ({
    request,
  }) => {
    const bearer = receivers.get('bearer') as ReceiverHandle;
    const sent: { svixId: string; sentAt: number }[] = [];
    for (let i = 0; i < 20; i += 1) {
      const { body } = eventBody('product.created');
      const sentAt = Date.now();
      sent.push({ svixId: await sendSvixMessage(request, partner.id, body), sentAt });
    }
    const samples: number[] = [];
    for (const { svixId, sentAt } of sent) {
      let receivedAt = Number.NaN;
      await waitFor(
        async () => {
          const reply = await getJson<{ receivedAt: string }>(`${bearer.url}/v1/events/${svixId}`, readHeaders());
          if (reply.status === 200) receivedAt = Date.parse(reply.body.receivedAt);
          return reply.status === 200;
        },
        20_000,
        `${svixId} stored`,
      );
      samples.push(receivedAt - sentAt);
    }
    const value = p95(samples);
    console.log(`delivery delay p95: ${Math.round(value)} ms over ${samples.length} Svix messages`);
    expect(value).toBeLessThan(2000);
  });

  test('AC-2: receipt p95 is under 50 ms over 200 signed deliveries straight to the receiver', async () => {
    const bearer = receivers.get('bearer') as ReceiverHandle;
    const samples: number[] = [];
    for (let i = 0; i < 200; i += 1) {
      const { body } = eventBody('product.created');
      const started = performance.now();
      const reply = await deliverSigned(bearer, `msg_receipt_${randomUUID()}`, body);
      samples.push(performance.now() - started);
      expect(reply.status).toBe(204);
    }
    const value = p95(samples);
    console.log(`receipt p95: ${Math.round(value)} ms over ${samples.length} deliveries`);
    expect(value).toBeLessThan(50);
  });

  test('AC-2: BFF list p95 is under 100 ms over 100 calls with 1000 events stored', async () => {
    test.setTimeout(120_000);
    const bearer = receivers.get('bearer') as ReceiverHandle;
    const missing = 1000 - (await receiverEvents(bearer)).stats.total;
    for (let start = 0; start < missing; start += 50) {
      const batch = Array.from({ length: Math.min(50, missing - start) }, () =>
        deliverSigned(bearer, `msg_fill_${randomUUID()}`, eventBody('customer.created').body),
      );
      for (const reply of await Promise.all(batch)) expect(reply.status).toBe(204);
    }
    const summary = await bffGet<Summary>('/v1/summary');
    expect(summary.body.total).toBe(1000);

    const samples: number[] = [];
    for (let i = 0; i < 100; i += 1) {
      const started = performance.now();
      const reply = await bffGet<WebhookList>('/v1/webhooks?limit=100');
      samples.push(performance.now() - started);
      expect(reply.status).toBe(200);
      expect(reply.body.data).toHaveLength(100);
    }
    const value = p95(samples);
    console.log(`BFF list p95: ${Math.round(value)} ms over ${samples.length} calls with 1000 events stored`);
    expect(value).toBeLessThan(100);
  });

  test('AC-3: no log line or BFF reply holds a secret, and no log line holds an event body value', async () => {
    const secrets = [...receivers.values()].flatMap((handle) => handle.secrets);
    secrets.push(signInHeaders().authorization.slice('Bearer '.length));
    const logs = services.map((service) => service.output()).join('\n');
    expect(logs.length).toBeGreaterThan(0);
    expect(logs).toContain('delivery stored');

    for (const secret of secrets) {
      expect(logs, 'a log line holds a secret').not.toContain(secret);
      for (const reply of bffReplies) expect(reply, 'a BFF reply holds a secret').not.toContain(secret);
    }
    expect(bodyValues.length).toBeGreaterThan(0);
    for (const value of bodyValues) {
      expect(logs, 'a log line holds an event body value').not.toContain(value);
    }
  });
});
