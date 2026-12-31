import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { EVENT_TYPES, loadSchema } from '@svix-webhooks-experiment/api-events';
import { expect, type APIRequestContext } from '@playwright/test';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run the tests through playwright.config.ts.`);
  return value;
}

const svixUrl = (path: string) => `${required('SVIX_SERVER_URL').replace(/\/$/, '')}/api/v1${path}`;
const svixHeaders = () => ({ authorization: `Bearer ${required('PORTAL_TEST_SVIX_TOKEN')}` });
export const portalUrl = (path: string) => `${required('PORTAL_TEST_URL')}${path}`;
export const operatorHeaders = () => ({ authorization: `Bearer ${required('PORTAL_TEST_OPERATOR_TOKEN')}` });
export const partnerHeaders = (token: string) => ({ authorization: `Bearer ${token}` });

export interface Partner {
  id: string;
  name: string;
  token: string;
}

/** Registers the 11 event types with their schemas in Svix, as the dispatcher does at start. */
export async function ensureEventTypes(request: APIRequestContext): Promise<void> {
  for (const name of EVENT_TYPES) {
    const response = await request.put(svixUrl(`/event-type/${name}/`), {
      headers: svixHeaders(),
      data: { description: name, schemas: { 1: loadSchema(name) } },
    });
    expect([200, 201]).toContain(response.status());
  }
}

/** Onboards one partner through the portal and returns its one-time token. */
export async function createPartner(request: APIRequestContext, name: string): Promise<Partner> {
  const response = await request.post(portalUrl('/v1/partners'), { headers: operatorHeaders(), data: { name } });
  expect(response.status()).toBe(201);
  return (await response.json()) as Partner;
}

/** Disables an endpoint in Svix, as Svix does itself after days of failed deliveries. */
export async function disableEndpoint(request: APIRequestContext, appId: string, endpointId: string): Promise<void> {
  const response = await request.patch(svixUrl(`/app/${appId}/endpoint/${endpointId}/`), {
    headers: svixHeaders(),
    data: { disabled: true },
  });
  expect(response.status()).toBe(200);
}

/** Sends one Svix message to a partner application, as the dispatcher does for each event. */
export async function sendSvixMessage(request: APIRequestContext, appId: string, eventId: string): Promise<void> {
  const response = await request.post(svixUrl(`/app/${appId}/msg/`), {
    headers: svixHeaders(),
    data: { eventType: 'product.created', eventId, payload: { id: eventId, type: 'product.created' } },
  });
  expect(response.status()).toBe(202);
}

/** Reads when Svix tries a message at an endpoint again by itself. Null means never. */
export async function nextAttemptOf(request: APIRequestContext, appId: string, messageId: string): Promise<string | null> {
  const response = await request.get(svixUrl(`/app/${appId}/msg/${messageId}/endpoint/`), { headers: svixHeaders() });
  expect(response.status()).toBe(200);
  return ((await response.json()) as { data: { nextAttempt: string | null }[] }).data[0]?.nextAttempt ?? null;
}

export interface Delivery {
  path: string;
  headers: IncomingHttpHeaders;
  body: string;
}

/** A local HTTP receiver that records each delivery, standing in for partner endpoints. */
export class TestReceiver {
  readonly deliveries: Delivery[] = [];
  /** What each delivery gets from now on. */
  answer: { status: number; body?: string } = { status: 204 };
  private server: Server | undefined;

  async start(): Promise<string> {
    this.server = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        this.deliveries.push({ path: request.url ?? '', headers: request.headers, body });
        response.writeHead(this.answer.status).end(this.answer.body);
      });
    });
    await new Promise<void>((resolve) => this.server?.listen(0, '127.0.0.1', resolve));
    const { port } = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
  }
}

/** Polls until the check returns true, or fails after the timeout. */
export async function pollUntil(check: () => boolean, timeoutMs: number): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > end) throw new Error(`condition not met within ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

export function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1] ?? Number.NaN;
}
