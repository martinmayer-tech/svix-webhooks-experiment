import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isOwnedEventType, EVENT_TYPES, validateEvent } from '@svix-webhooks-experiment/api-events';
import { expect, type APIRequestContext } from '@playwright/test';
import { Webhook } from 'svix';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run the tests through playwright.config.ts.`);
  return value;
}

const svixUrl = (path: string) => `${required('SVIX_SERVER_URL').replace(/\/$/, '')}/api/v1${path}`;
const svixHeaders = () => ({ authorization: `Bearer ${required('RECEIVER_TEST_SVIX_TOKEN')}` });
const portalUrl = (path: string) => `${required('RECEIVER_TEST_PORTAL_URL')}${path}`;
const partnerHeaders = (token: string) => ({ authorization: `Bearer ${token}` });
export const readHeaders = () => ({ authorization: `Bearer ${required('RECEIVER_TEST_READ_TOKEN')}` });
/** The header that a signed-in caller of the BFF sends. */
export const signInHeaders = () => ({ authorization: `Bearer ${required('RECEIVER_TEST_SIGN_IN_TOKEN')}` });

const BFF_PORT = 3400;
export const bffUrl = (path: string) => `http://127.0.0.1:${BFF_PORT}${path}`;

const receiverDir = fileURLToPath(new URL('../..', import.meta.url));
const bffDir = fileURLToPath(new URL('../../../partner-bff', import.meta.url));

export type AuthOption = 'none' | 'bearer' | 'apiKey' | 'basic';

/** One auth option: the portal auth, the matching receiver settings, and the header a delivery carries. */
export interface AuthSetup {
  type: AuthOption;
  port: number;
  portalAuth: Record<string, string>;
  receiverEnv: Record<string, string>;
  deliveryHeaders: Record<string, string>;
  secrets: string[];
}

const fresh = (prefix: string) => `${prefix}-${randomBytes(18).toString('base64url')}`;
const bearerToken = fresh('bearer');
const apiKey = fresh('key');
const basicUser = 'acme';
const basicPassword = fresh('pass');
const basicHeader = `Basic ${Buffer.from(`${basicUser}:${basicPassword}`).toString('base64')}`;

/** The four auth options, each on its own receiver port from 3300 to 3303. */
export const AUTH_OPTIONS: readonly AuthSetup[] = [
  { type: 'none', port: 3300, portalAuth: { type: 'none' }, receiverEnv: {}, deliveryHeaders: {}, secrets: [] },
  {
    type: 'bearer',
    port: 3301,
    portalAuth: { type: 'bearer', token: bearerToken },
    receiverEnv: { RECEIVER_AUTH_TOKEN: bearerToken },
    deliveryHeaders: { authorization: `Bearer ${bearerToken}` },
    secrets: [bearerToken],
  },
  {
    type: 'apiKey',
    port: 3302,
    portalAuth: { type: 'apiKey', headerName: 'X-Partner-Key', key: apiKey },
    receiverEnv: { RECEIVER_API_KEY_HEADER: 'X-Partner-Key', RECEIVER_API_KEY: apiKey },
    deliveryHeaders: { 'x-partner-key': apiKey },
    secrets: [apiKey],
  },
  {
    type: 'basic',
    port: 3303,
    portalAuth: { type: 'basic', username: basicUser, password: basicPassword },
    receiverEnv: { RECEIVER_BASIC_USERNAME: basicUser, RECEIVER_BASIC_PASSWORD: basicPassword },
    deliveryHeaders: { authorization: basicHeader },
    secrets: [basicPassword, basicHeader.slice('Basic '.length)],
  },
];

export interface Partner {
  id: string;
  name: string;
  token: string;
}

export interface RegisteredEndpoint {
  setup: AuthSetup;
  signingSecret: string;
}

export interface ReceiverHandle {
  type: AuthOption;
  url: string;
  signingSecret: string;
  deliveryHeaders: Record<string, string>;
  /** Every secret value this receiver holds: signing secret, auth values, and the read token. */
  secrets: string[];
  service: ChildService;
}

export interface StoredEventList {
  data: { id: string; eventType: string; receivedAt: string }[];
  nextCursor: string | null;
  stats: { total: number; byEventType: Record<string, number> };
}

/** Registers the 11 event types in Svix, as the dispatcher does at start. A 409 means the type exists. */
export async function ensureEventTypes(request: APIRequestContext): Promise<void> {
  for (const name of EVENT_TYPES) {
    const response = await request.post(svixUrl('/event-type/'), {
      headers: svixHeaders(),
      data: { name, description: name },
    });
    expect([201, 409]).toContain(response.status());
  }
}

/** Onboards one partner through the portal. The partner id is its Svix application id. */
export async function createPartner(request: APIRequestContext, name: string): Promise<Partner> {
  const response = await request.post(portalUrl('/v1/partners'), {
    headers: { authorization: `Bearer ${required('RECEIVER_TEST_OPERATOR_TOKEN')}` },
    data: { name },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as Partner;
}

/** Registers one endpoint through the portal on its receiver port, then reads its signing secret. */
export async function registerEndpoint(
  request: APIRequestContext,
  token: string,
  setup: AuthSetup,
): Promise<RegisteredEndpoint> {
  const created = await request.post(portalUrl('/v1/endpoints'), {
    headers: partnerHeaders(token),
    data: { url: `http://127.0.0.1:${setup.port}/webhooks`, auth: setup.portalAuth },
  });
  expect(created.status(), setup.type).toBe(201);
  const { id } = (await created.json()) as { id: string };
  const secret = await request.get(portalUrl(`/v1/endpoints/${id}/secret`), { headers: partnerHeaders(token) });
  expect(secret.status(), setup.type).toBe(200);
  const { key } = (await secret.json()) as { key: string };
  return { setup, signingSecret: key };
}

/** Deletes the Svix applications the run created, so the local Svix does not fill up. */
export async function deleteSvixApps(request: APIRequestContext, appIds: string[]): Promise<void> {
  for (const appId of appIds) {
    const response = await request.delete(svixUrl(`/app/${appId}/`), { headers: svixHeaders() });
    expect([204, 404]).toContain(response.status());
  }
}

/** Sends one Svix message with an event body as its payload, and returns the message id (the svix-id). */
export async function sendSvixMessage(request: APIRequestContext, appId: string, body: string): Promise<string> {
  const payload = JSON.parse(body) as { id: string; type: string };
  const response = await request.post(svixUrl(`/app/${appId}/msg/`), {
    headers: svixHeaders(),
    data: { eventType: payload.type, eventId: payload.id, payload },
  });
  expect(response.status()).toBe(202);
  return ((await response.json()) as { id: string }).id;
}

/** Sends one signed delivery straight to a receiver, with its right auth header. */
export async function deliverSigned(handle: ReceiverHandle, svixId: string, body: string): Promise<{ status: number }> {
  // One clock read signs and stamps the delivery, so a second boundary cannot split them.
  const signedAt = new Date();
  const response = await fetch(`${handle.url}/webhooks`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'svix-id': svixId,
      'svix-timestamp': String(Math.floor(signedAt.getTime() / 1000)),
      'svix-signature': new Webhook(handle.signingSecret).sign(svixId, signedAt, body),
      ...handle.deliveryHeaders,
    },
    body,
  });
  await response.arrayBuffer();
  return { status: response.status };
}

/** A GET with the reply status, parsed body, and raw text of the headers and body. */
export async function getJson<T>(
  url: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; body: T; raw: string }> {
  const response = await fetch(url, { headers });
  const text = await response.text();
  const raw = `${JSON.stringify([...response.headers.entries()])}\n${text}`;
  return { status: response.status, body: (text ? JSON.parse(text) : undefined) as T, raw };
}

type SentType = 'product.created' | 'customer.created' | 'order.status-changed';

const PARTNER_ID = 'app_2receivertest';

/** A schema-valid event body with unique values, and the values a log line must never hold. */
export function eventBody(type: SentType): { body: string; values: string[] } {
  const stamp = new Date().toISOString();
  const tag = randomBytes(9).toString('hex');
  let data: Record<string, unknown>;
  let values: string[];
  if (type === 'product.created') {
    const name = `Sentinel Product ${tag}`;
    data = { id: randomUUID(), name, price: { amount: 1250, currency: 'GBP' }, createdAt: stamp, updatedAt: stamp };
    values = [name];
  } else if (type === 'customer.created') {
    const name = `Sentinel Customer ${tag}`;
    const email = `sentinel-${tag}@example.test`;
    data = { id: randomUUID(), partnerId: PARTNER_ID, name, email, createdAt: stamp, updatedAt: stamp };
    values = [name, email];
  } else {
    const lineName = `Sentinel Line ${tag}`;
    const money = { amount: 500, currency: 'GBP' };
    const order = {
      id: randomUUID(),
      partnerId: PARTNER_ID,
      customerId: randomUUID(),
      status: 'paid',
      lines: [{ productId: randomUUID(), name: lineName, quantity: 1, unitPrice: money, lineTotal: money }],
      total: money,
      createdAt: stamp,
      updatedAt: stamp,
    };
    data = { order, previousStatus: 'pending', status: 'paid' };
    values = [lineName];
  }
  const owner = isOwnedEventType(type) ? { partnerId: PARTNER_ID } : {};
  const event = { id: randomUUID(), type, ...owner, occurredAt: stamp, data };
  const checked = validateEvent(event);
  if (!checked.valid) throw new Error(`test event breaks its schema: ${checked.errors.join('; ')}`);
  return { body: JSON.stringify(event), values };
}

/** A service process the spec starts. It keeps the process output in memory for the log scan. */
export class ChildService {
  private readonly chunks: string[] = [];
  private readonly child: ChildProcess;
  private exited = false;

  constructor(
    readonly name: string,
    cwd: string,
    env: Record<string, string>,
  ) {
    const base = { ...process.env };
    delete base['SVIX_JWT_SECRET'];
    // `node --import tsx` runs the service in this one process, so a signal reaches the server itself.
    this.child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd,
      env: { ...base, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    this.child.stdout?.on('data', (chunk: Buffer) => this.chunks.push(chunk.toString('utf8')));
    this.child.stderr?.on('data', (chunk: Buffer) => this.chunks.push(chunk.toString('utf8')));
    this.child.on('exit', () => {
      this.exited = true;
    });
  }

  output(): string {
    return this.chunks.join('');
  }

  /** Waits until GET /health answers 200, or fails with a note on the exit. */
  async ready(url: string): Promise<void> {
    await waitFor(
      async () => {
        if (this.exited) throw new Error(`${this.name} exited before it was healthy`);
        try {
          return (await fetch(`${url}/health`)).status === 200;
        } catch {
          return false;
        }
      },
      20_000,
      `${this.name} is healthy`,
    ).catch(async (error: unknown) => {
      await this.stop();
      throw error;
    });
  }

  async stop(): Promise<void> {
    if (this.exited) return;
    const gone = new Promise<void>((resolve) => this.child.once('exit', () => resolve()));
    this.child.kill('SIGTERM');
    const timer = setTimeout(() => this.child.kill('SIGKILL'), 5_000);
    await gone;
    clearTimeout(timer);
  }
}

/** Starts one receiver with its endpoint's signing secret and the matching auth settings. */
export async function startReceiver(endpoint: RegisteredEndpoint): Promise<ReceiverHandle> {
  const { setup, signingSecret } = endpoint;
  const readToken = required('RECEIVER_TEST_READ_TOKEN');
  const service = new ChildService(`receiver-${setup.type}`, receiverDir, {
    RECEIVER_SIGNING_SECRET: signingSecret,
    RECEIVER_AUTH_TYPE: setup.type,
    RECEIVER_READ_TOKEN: readToken,
    RECEIVER_MAX_EVENTS: '1000',
    PORT: String(setup.port),
    HOST: '127.0.0.1',
    ...setup.receiverEnv,
  });
  const url = `http://127.0.0.1:${setup.port}`;
  await service.ready(url);
  return {
    type: setup.type,
    url,
    signingSecret,
    deliveryHeaders: setup.deliveryHeaders,
    secrets: [signingSecret, readToken, ...setup.secrets],
    service,
  };
}

/** Starts the BFF on port 3400 against one receiver. */
export async function startBff(receiverUrl: string): Promise<ChildService> {
  const service = new ChildService('bff', bffDir, {
    RECEIVER_URL: receiverUrl,
    // The specs send over 600 requests a minute from one address (ADR-0045).
    RATE_LIMIT_PER_MINUTE: '100000',
    RECEIVER_READ_TOKEN: required('RECEIVER_TEST_READ_TOKEN'),
    BFF_SIGN_IN_TOKEN: required('RECEIVER_TEST_SIGN_IN_TOKEN'),
    PORT: String(BFF_PORT),
    HOST: '127.0.0.1',
  });
  await service.ready(bffUrl(''));
  return service;
}

/** Polls until the check returns true, or fails after the timeout. */
export async function waitFor(check: () => Promise<boolean>, timeoutMs: number, label: string): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`${label}: not met within ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

export function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1] ?? Number.NaN;
}
