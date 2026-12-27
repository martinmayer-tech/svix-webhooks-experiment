// REGRESSION-CANDIDATE: covers the span path from six services through a real ADOT collector, tagged for human review
import { randomBytes, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { ATTRIBUTE_ALLOWLIST } from '../../src/export-filter.js';
import {
  ChildService,
  PORTS,
  SERVICE_NAMES,
  callJson,
  freshTraceparent,
  localUrl,
  p95,
  required,
  sinkSpans,
  srcDir,
  startCollector,
  waitFor,
  type Collector,
} from './support.js';
import { SPAN_KIND, startTraceSink, type SinkSpan, type TraceSink } from './trace-sink.js';

interface Product {
  id: string;
  name: string;
}

interface CreatedProduct {
  product: Product;
  traceId: string;
  /** Epoch ms at which the `core-api` reply body was fully read. */
  replyEndedAt: number;
}

const coreApiUrl = (path: string) => `${localUrl(PORTS.coreApi)}${path}`;
const portalUrl = (path: string) => `${localUrl(PORTS.portal)}${path}`;
const svixUrl = (path: string) => `${required('SVIX_SERVER_URL').replace(/\/$/, '')}/api/v1${path}`;
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

const SPAN_WAIT_MS = 30_000;
const READ_CALLS = 200;
const CREATE_CALLS = 20;
const READ_P95_LIMIT_MS = 100;
const EXPORT_P95_LIMIT_MS = 5_000;

test.describe.configure({ mode: 'serial' });

test.describe('req-805-system-trace-flow: spans from six services through the ADOT collector', () => {
  const services: ChildService[] = [];
  const created: CreatedProduct[] = [];
  // Every secret and payload value of the run. No sink span may hold one (AC-3).
  const secrets: string[] = [];
  let collector: Collector | undefined;
  let sink: TraceSink | undefined;
  let partnerAppId: string | undefined;

  const spans = () => sinkSpans(sink?.url ?? '');

  /** Waits until the sink holds a span that `match` accepts, and returns it. */
  const waitForSpan = async (label: string, match: (span: SinkSpan) => boolean): Promise<SinkSpan> => {
    let found: SinkSpan | undefined;
    await waitFor(
      async () => {
        found = (await spans()).find(match);
        return found !== undefined;
      },
      SPAN_WAIT_MS,
      `the sink holds ${label}`,
    );
    return found as SinkSpan;
  };

  /** Starts one service from `src/server.ts` of its component, or from `script` when given. */
  const startService = async (
    component: string,
    port: number,
    env: Record<string, string>,
    { name = component, script = 'src/server.ts', healthPath = '/health' } = {},
  ) => {
    const service = new ChildService(name, srcDir(component), script, { PORT: String(port), ...env });
    services.push(service);
    await service.ready(`${localUrl(port)}${healthPath}`);
  };

  /** Creates one product with a fresh `traceparent`, so the spec can find its server span. */
  const createProduct = async (): Promise<CreatedProduct> => {
    const name = `Trace Sentinel ${randomBytes(9).toString('hex')}`;
    secrets.push(name);
    const { traceId, traceparent } = freshTraceparent();
    const reply = await callJson<Product>(coreApiUrl('/api/v1/products'), {
      method: 'POST',
      headers: { 'x-api-key': required('TRACE_TEST_CORE_API_KEY'), traceparent },
      body: { name, price: { amount: 1250, currency: 'GBP' } },
    });
    const replyEndedAt = Date.now();
    expect(reply.status).toBe(201);
    const entry = { product: reply.body, traceId, replyEndedAt };
    created.push(entry);
    return entry;
  };

  test.beforeAll(async () => {
    test.setTimeout(180_000);
    const svixToken = required('TRACE_TEST_SVIX_TOKEN');
    const operatorToken = required('TRACE_TEST_OPERATOR_TOKEN');
    const readToken = required('TRACE_TEST_READ_TOKEN');
    const signInToken = required('TRACE_TEST_SIGN_IN_TOKEN');
    const endpointToken = required('TRACE_TEST_ENDPOINT_TOKEN');
    const coreApiKey = required('TRACE_TEST_CORE_API_KEY');
    secrets.push(svixToken, operatorToken, readToken, signInToken, endpointToken, coreApiKey, required('SVIX_JWT_SECRET'));

    sink = await startTraceSink(PORTS.sink);
    collector = await startCollector(sink.url);

    const fakeAwsUrl = localUrl(PORTS.fakeAws);
    await startService(
      'webhook-dispatcher',
      PORTS.fakeAws,
      { FAKE_AWS_PORT: String(PORTS.fakeAws) },
      { name: 'fake-aws', script: 'tests/system/fake-aws.ts', healthPath: '/_health' },
    );
    await startService('core-api', PORTS.coreApi, {
      CORE_API_KEYS: coreApiKey,
      // The specs send over 600 requests a minute from one address (ADR-0045).
      RATE_LIMIT_PER_MINUTE: '100000',
      EVENTS_PUBLISHER: 'eventbridge',
      EVENT_BUS_NAME: 'svix-webhooks-experiment-trace-test',
      EVENT_OUTBOX_FILE: join(tmpdir(), `core-api-${randomUUID()}.jsonl`),
      EVENTBRIDGE_ENDPOINT: fakeAwsUrl,
    });
    await startService('webhook-dispatcher', PORTS.dispatcher, {
      SQS_QUEUE_URL: `${fakeAwsUrl}/000000000000/svix-webhooks-experiment-trace-test`,
      SQS_ENDPOINT: fakeAwsUrl,
      SQS_WAIT_SECONDS: '1',
      SVIX_SERVER_URL: required('SVIX_SERVER_URL'),
      SVIX_AUTH_TOKEN: svixToken,
    });
    await startService('partner-portal', PORTS.portal, {
      SVIX_SERVER_URL: required('SVIX_SERVER_URL'),
      SVIX_AUTH_TOKEN: svixToken,
      PORTAL_OPERATOR_TOKEN: operatorToken,
      // The specs send over 600 requests a minute from one address (ADR-0045).
      RATE_LIMIT_PER_MINUTE: '100000',
      PORTAL_ALLOW_HTTP: 'true',
      PORTAL_ALLOW_PRIVATE_HOSTS: 'true',
    });

    // One partner and one Bearer endpoint on the receiver port, as the REQ-506 receiver spec does.
    const partner = await callJson<{ id: string; token: string }>(portalUrl('/v1/partners'), {
      method: 'POST',
      headers: bearer(operatorToken),
      body: { name: `Trace flow ${randomBytes(6).toString('hex')}` },
    });
    expect(partner.status).toBe(201);
    partnerAppId = partner.body.id;
    secrets.push(partner.body.token);
    const endpoint = await callJson<{ id: string }>(portalUrl('/v1/endpoints'), {
      method: 'POST',
      headers: bearer(partner.body.token),
      body: { url: `${localUrl(PORTS.receiver)}/webhooks`, auth: { type: 'bearer', token: endpointToken } },
    });
    expect(endpoint.status).toBe(201);
    const secret = await callJson<{ key: string }>(portalUrl(`/v1/endpoints/${endpoint.body.id}/secret`), {
      headers: bearer(partner.body.token),
    });
    expect(secret.status).toBe(200);
    secrets.push(secret.body.key);

    await startService('partner-receiver', PORTS.receiver, {
      RECEIVER_SIGNING_SECRET: secret.body.key,
      RECEIVER_AUTH_TYPE: 'bearer',
      RECEIVER_AUTH_TOKEN: endpointToken,
      RECEIVER_READ_TOKEN: readToken,
      RECEIVER_MAX_EVENTS: '1000',
    });
    await startService('partner-bff', PORTS.bff, {
      RECEIVER_URL: localUrl(PORTS.receiver),
      // The specs send over 600 requests a minute from one address (ADR-0045).
      RATE_LIMIT_PER_MINUTE: '100000',
      RECEIVER_READ_TOKEN: readToken,
      BFF_SIGN_IN_TOKEN: signInToken,
    });
    await startService('partner-site', PORTS.site, {
      SITE_BFF_URL: localUrl(PORTS.bff),
    });
  });

  // Each step runs even when an earlier one fails, so no process or container outlives the run.
  test.afterAll(async () => {
    await Promise.allSettled(services.map((service) => service.stop()));
    if (partnerAppId !== undefined) {
      const svixAuth = bearer(required('TRACE_TEST_SVIX_TOKEN'));
      await fetch(svixUrl(`/app/${partnerAppId}/`), { method: 'DELETE', headers: svixAuth }).catch(() => undefined);
    }
    await collector?.stop();
    await sink?.close();
  });

  test('req-805-system-trace-flow AC-1: one event trace and six services', async () => {
    const { traceId } = await createProduct();

    const server = await waitForSpan('the core-api server span', (span) =>
      span.traceId === traceId && span.serviceName === 'core-api' && span.kind === SPAN_KIND.server,
    );
    expect(server.name).toBe('POST /api/v1/products');
    const publish = await waitForSpan('the publish span', (span) =>
      span.traceId === traceId && span.serviceName === 'core-api' && span.name === 'publish product.created',
    );
    const eventId = publish.attributes['event.id'];
    expect(typeof eventId).toBe('string');
    const processSpan = await waitForSpan('the dispatcher process span', (span) =>
      span.traceId === traceId && span.serviceName === 'webhook-dispatcher' && span.name === 'process product.created',
    );
    expect(processSpan.attributes['event.id']).toBe(eventId);
    const svixPort = Number(new URL(required('SVIX_SERVER_URL')).port);
    const svixCall = await waitForSpan('the dispatcher client span to Svix', (span) =>
      span.traceId === traceId &&
      span.serviceName === 'webhook-dispatcher' &&
      span.kind === SPAN_KIND.client &&
      span.parentSpanId === processSpan.spanId &&
      span.attributes['server.port'] === svixPort,
    );
    expect(svixCall.attributes['http.request.method']).toBe('POST');

    // Svix ends the trace, so the delivery joins by event.id (ADR-0027).
    const delivery = await waitForSpan('the receiver delivery span', (span) =>
      span.serviceName === 'partner-receiver' && span.attributes['event.id'] === eventId,
    );
    expect(delivery.name).toBe('POST /webhooks');
    // The receiver sets these attributes after its checks and replies 204 once it stores the delivery.
    expect(delivery.attributes['http.response.status_code']).toBe(204);
    expect(delivery.attributes['svix.message.id']).toMatch(/^msg_/);

    const read = await callJson<{ data: unknown[] }>(`${localUrl(PORTS.bff)}/v1/webhooks`, {
      headers: bearer(required('TRACE_TEST_SIGN_IN_TOKEN')),
    });
    expect(read.status).toBe(200);
    const bffSpan = await waitForSpan('the BFF read span', (span) =>
      span.serviceName === 'partner-bff' && span.kind === SPAN_KIND.server && span.name === 'GET /v1/webhooks',
    );
    await waitForSpan('the receiver span of the BFF call', (span) =>
      span.serviceName === 'partner-receiver' && span.kind === SPAN_KIND.server && span.traceId === bffSpan.traceId,
    );

    const page = await fetch(`${localUrl(PORTS.site)}/`);
    expect(page.status).toBe(200);
    const config = await callJson<unknown>(`${localUrl(PORTS.site)}/config.json`);
    expect(config.status).toBe(200);

    await waitFor(
      async () => {
        const names = new Set((await spans()).map((span) => span.serviceName));
        return SERVICE_NAMES.every((name) => names.has(name));
      },
      SPAN_WAIT_MS,
      'the sink holds all six service names',
    );
  });

  test('req-805-system-trace-flow AC-2: the read and export targets hold with tracing on', async () => {
    const { product } = created[0] ?? (await createProduct());
    const readTimes: number[] = [];
    for (let call = 0; call < READ_CALLS; call += 1) {
      const started = performance.now();
      const reply = await fetch(coreApiUrl(`/api/v1/products/${product.id}`), {
        headers: { 'x-api-key': required('TRACE_TEST_CORE_API_KEY') },
      });
      await reply.arrayBuffer();
      readTimes.push(performance.now() - started);
      expect(reply.status).toBe(200);
    }

    const creates: CreatedProduct[] = [];
    for (let call = 0; call < CREATE_CALLS; call += 1) creates.push(await createProduct());
    const delays: number[] = [];
    await waitFor(
      async () => {
        const held = await spans();
        delays.length = 0;
        for (const { traceId, replyEndedAt } of creates) {
          const server = held.find(
            (span) => span.traceId === traceId && span.serviceName === 'core-api' && span.kind === SPAN_KIND.server,
          );
          if (server !== undefined) delays.push(server.arrivedAt - replyEndedAt);
        }
        return delays.length === creates.length;
      },
      SPAN_WAIT_MS,
      `the sink holds the server span of all ${CREATE_CALLS} creates`,
    );

    const readP95 = p95(readTimes);
    const exportP95 = p95(delays);
    console.log(`req-805 read p95: ${readP95.toFixed(1)} ms over ${READ_CALLS} calls`);
    console.log(`req-805 export delay p95: ${exportP95.toFixed(0)} ms over ${CREATE_CALLS} creates`);
    expect(readP95).toBeLessThan(READ_P95_LIMIT_MS);
    expect(exportP95).toBeLessThan(EXPORT_P95_LIMIT_MS);
  });

  test('req-805-system-trace-flow AC-3: no span holds a secret or an attribute outside the allowlist', async () => {
    // The scan waits until every create's process and delivery spans have arrived, so the whole run is in the sink.
    await waitFor(
      async () => {
        const held = await spans();
        const eventIds = held
          .filter((span) => span.name === 'publish product.created' && created.some((entry) => entry.traceId === span.traceId))
          .map((span) => span.attributes['event.id']);
        const idsOf = (serviceName: string) =>
          new Set(held.filter((span) => span.serviceName === serviceName).map((span) => span.attributes['event.id']));
        const processed = idsOf('webhook-dispatcher');
        const delivered = idsOf('partner-receiver');
        return eventIds.length === created.length && eventIds.every((id) => processed.has(id) && delivered.has(id));
      },
      SPAN_WAIT_MS,
      'the sink holds the process and delivery spans of every create',
    );

    const held = await spans();
    expect(new Set(held.map((span) => span.serviceName))).toEqual(new Set(SERVICE_NAMES));
    expect(secrets.every((secret) => secret.length >= 8)).toBe(true);
    const findings: string[] = [];
    for (const span of held) {
      const where = `${span.serviceName} "${span.name}"`;
      const attributeSets = [
        ['attribute', span.attributes],
        ['resource attribute', span.resource],
        ...span.events.map((event) => [`event "${event.name}" attribute`, event.attributes] as const),
      ] as const;
      for (const [kind, attributes] of attributeSets) {
        for (const [key, value] of Object.entries(attributes)) {
          if (!ATTRIBUTE_ALLOWLIST.has(key)) findings.push(`${where}: ${kind} ${key} is outside the allowlist`);
          const text = `${key}=${typeof value === 'string' ? value : JSON.stringify(value)}`;
          if (secrets.some((secret) => text.includes(secret))) findings.push(`${where}: ${kind} ${key} holds a secret value`);
        }
      }
      if (secrets.some((secret) => span.name.includes(secret))) findings.push(`${where}: the span name holds a secret value`);
    }
    expect(findings).toEqual([]);
  });
});
