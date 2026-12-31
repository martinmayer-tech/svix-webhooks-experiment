import { spawn, type ChildProcess } from 'node:child_process';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isOwnedEventType, validateEvent } from '@svix-webhooks-experiment/api-events';
import type { Page } from '@playwright/test';

export const SITE_ORIGIN = 'http://127.0.0.1:3500';
export const BFF_ORIGIN = 'http://127.0.0.1:3400';
export const RECEIVER_ORIGIN = 'http://127.0.0.1:3300';

export const LOADING = 'Loading webhooks.';
export const EMPTY = 'No webhooks yet.';
export const UNREACHABLE = 'The webhook service is not reachable.';

const receiverDir = fileURLToPath(new URL('../../../partner-receiver', import.meta.url));
const bffDir = fileURLToPath(new URL('../../../partner-bff', import.meta.url));

/** Every child a spec starts. A worker that exits early still kills them. */
const liveChildren = new Set<ChildProcess>();
process.once('exit', () => {
  for (const child of liveChildren) child.kill('SIGKILL');
});

/** Polls until the check returns true, or fails after the timeout. */
export async function waitFor(check: () => Promise<boolean>, timeoutMs: number, label: string): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`${label}: not met within ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

/** A service process the spec starts with `node --import tsx src/server.ts`. */
export class ChildService {
  private readonly chunks: string[] = [];
  private readonly child: ChildProcess;
  private exited = false;

  constructor(
    readonly name: string,
    cwd: string,
    env: Record<string, string>,
  ) {
    // `node --import tsx` runs the service in this one process, so a signal reaches the server itself.
    this.child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd,
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    liveChildren.add(this.child);
    this.child.stdout?.on('data', (chunk: Buffer) => this.chunks.push(chunk.toString('utf8')));
    this.child.stderr?.on('data', (chunk: Buffer) => this.chunks.push(chunk.toString('utf8')));
    this.child.on('exit', () => {
      this.exited = true;
      liveChildren.delete(this.child);
    });
  }

  get running(): boolean {
    return !this.exited;
  }

  output(): string {
    return this.chunks.join('');
  }

  /** Waits until GET /health answers 200, or fails with a note on the exit. */
  async ready(origin: string): Promise<void> {
    await waitFor(
      async () => {
        if (this.exited) throw new Error(`${this.name} exited before it was healthy:\n${this.output()}`);
        try {
          return (await fetch(`${origin}/health`)).status === 200;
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

/** A fresh `whsec_` signing secret, as Svix issues one: base64 of random key bytes. */
const freshSigningSecret = () => `whsec_${randomBytes(24).toString('base64')}`;
const freshReadToken = () => randomBytes(32).toString('base64url');

/**
 * One receiver on 3300 and one BFF on 3400 for one spec. `fresh()` gives each test an empty store.
 * The spec calls `stop()` in afterAll.
 */
export class SiteStack {
  readonly signingSecret = freshSigningSecret();
  readonly readToken = freshReadToken();
  readonly signInToken = freshReadToken();
  private receiver: ChildService | undefined;
  private bff: ChildService | undefined;

  /** The secret values no site reply may hold. */
  get secrets(): string[] {
    return [this.signingSecret, this.signingSecret.slice('whsec_'.length), this.readToken, this.signInToken];
  }

  async startReceiver(): Promise<void> {
    if (this.receiver?.running) return;
    this.receiver = new ChildService('receiver', receiverDir, {
      RECEIVER_SIGNING_SECRET: this.signingSecret,
      RECEIVER_AUTH_TYPE: 'none',
      RECEIVER_READ_TOKEN: this.readToken,
      RECEIVER_MAX_EVENTS: '1000',
      PORT: '3300',
      HOST: '127.0.0.1',
    });
    await this.receiver.ready(RECEIVER_ORIGIN);
  }

  async startBff(): Promise<void> {
    if (this.bff?.running) return;
    this.bff = new ChildService('bff', bffDir, {
      RECEIVER_URL: RECEIVER_ORIGIN,
      // The specs send over 600 requests a minute from one address (ADR-0045).
      RATE_LIMIT_PER_MINUTE: '100000',
      RECEIVER_READ_TOKEN: this.readToken,
      BFF_SIGN_IN_TOKEN: this.signInToken,
      BFF_ALLOWED_ORIGIN: SITE_ORIGIN,
      PORT: '3400',
      HOST: '127.0.0.1',
    });
    await this.bff.ready(BFF_ORIGIN);
  }

  /** Stops the receiver. The BFF then replies 502. */
  async stopReceiver(): Promise<void> {
    await this.receiver?.stop();
  }

  /** Stops the BFF. The page then meets a network failure. */
  async stopBff(): Promise<void> {
    await this.bff?.stop();
  }

  /** A new receiver with an empty store, and a running BFF. */
  async fresh(): Promise<void> {
    await this.stopReceiver();
    await this.startReceiver();
    await this.startBff();
  }

  async stop(): Promise<void> {
    await Promise.all([this.stopReceiver(), this.stopBff()]);
  }

  /** Opens the page and signs in, as a partner user does. */
  async openSite(page: Page): Promise<void> {
    await page.goto('/');
    await signIn(page, this.signInToken);
  }

  /** Sends one delivery to the receiver, signed in the Svix v1 scheme. */
  async deliver(sent: SentEvent): Promise<void> {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const key = Buffer.from(this.signingSecret.slice('whsec_'.length), 'base64');
    const signature = createHmac('sha256', key).update(`${sent.svixId}.${timestamp}.${sent.body}`).digest('base64');
    const response = await fetch(`${RECEIVER_ORIGIN}/webhooks`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'svix-id': sent.svixId,
        'svix-timestamp': timestamp,
        'svix-signature': `v1,${signature}`,
      },
      body: sent.body,
    });
    const text = await response.text();
    if (response.status !== 204) throw new Error(`delivery ${sent.svixId} got ${response.status}: ${text}`);
  }

  /** Builds and delivers events of the given types in order. The last one is the newest. */
  async deliverAll(types: SentType[]): Promise<SentEvent[]> {
    const sent: SentEvent[] = [];
    for (const type of types) {
      const event = buildEvent(type);
      await this.deliver(event);
      sent.push(event);
    }
    return sent;
  }
}

export type SentType = 'product.created' | 'customer.created' | 'order.created' | 'order.status-changed';

/** One schema-valid event, its svix-id, and the exact body sent. */
export interface SentEvent {
  svixId: string;
  type: SentType;
  subjectId: string;
  data: Record<string, unknown>;
  body: string;
}

const PARTNER_ID = 'app_2sitetest';

function orderData(stamp: string, status: string): Record<string, unknown> {
  const money = { amount: 500, currency: 'GBP' };
  return {
    id: randomUUID(),
    partnerId: PARTNER_ID,
    customerId: randomUUID(),
    status,
    lines: [{ productId: randomUUID(), name: 'Test line', quantity: 1, unitPrice: money, lineTotal: money }],
    total: money,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

/** Builds one event that passes `validateEvent`. `name` sets the product or customer name. */
export function buildEvent(type: SentType, name?: string): SentEvent {
  const stamp = new Date().toISOString();
  const tag = randomBytes(6).toString('hex');
  let data: Record<string, unknown>;
  let subjectId: string;
  if (type === 'product.created') {
    data = {
      id: randomUUID(),
      name: name ?? `Product ${tag}`,
      price: { amount: 1250, currency: 'GBP' },
      createdAt: stamp,
      updatedAt: stamp,
    };
    subjectId = data['id'] as string;
  } else if (type === 'customer.created') {
    data = {
      id: randomUUID(),
      partnerId: PARTNER_ID,
      name: name ?? `Customer ${tag}`,
      email: `customer-${tag}@example.test`,
      createdAt: stamp,
      updatedAt: stamp,
    };
    subjectId = data['id'] as string;
  } else if (type === 'order.created') {
    data = orderData(stamp, 'pending');
    subjectId = data['id'] as string;
  } else {
    const order = orderData(stamp, 'paid');
    data = { order, previousStatus: 'pending', status: 'paid' };
    subjectId = order['id'] as string;
  }
  const owner = isOwnedEventType(type) ? { partnerId: PARTNER_ID } : {};
  const event = { id: randomUUID(), type, ...owner, occurredAt: stamp, data };
  const checked = validateEvent(event);
  if (!checked.valid) throw new Error(`test event breaks its schema: ${checked.errors.join('; ')}`);
  return { svixId: `msg_${randomBytes(12).toString('hex')}`, type, subjectId, data, body: JSON.stringify(event) };
}

/** The BFF view of one webhook, read straight from the BFF. */
export interface WebhookView {
  id: string;
  eventType: string;
  resource: string;
  action: string;
  subjectId: string;
  receivedAt: string;
  data: Record<string, unknown>;
}

/** Reads one list page straight from the BFF, to compare the page against. */
export async function bffList(token: string, query = 'limit=20'): Promise<{ data: WebhookView[]; nextCursor: string | null }> {
  const response = await fetch(`${BFF_ORIGIN}/v1/webhooks?${query}`, { headers: { authorization: `Bearer ${token}` } });
  if (response.status !== 200) throw new Error(`BFF list replied ${response.status}`);
  return (await response.json()) as { data: WebhookView[]; nextCursor: string | null };
}

/** Fills in the sign-in form and sends it. */
export async function signIn(page: Page, token: string): Promise<void> {
  await page.getByLabel('Sign-in token').fill(token);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/** The webhook ids on show, top row first. */
export async function rowIds(page: Page): Promise<string[]> {
  return page
    .locator('#webhook-rows tr[data-testid="webhook-row"]')
    .evaluateAll((rows) => rows.map((row) => (row as HTMLElement).dataset['webhookId'] ?? ''));
}

export const rows = (page: Page) => page.locator('#webhook-rows tr[data-testid="webhook-row"]');

/** Waits in the page, on each animation frame, until the table holds `count` rows. */
export async function waitForRowCount(page: Page, count: number): Promise<void> {
  await page.waitForFunction(
    (n) => document.querySelectorAll('#webhook-rows tr[data-testid="webhook-row"]').length === n,
    count,
    { polling: 'raf' },
  );
}

export function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1] ?? Number.NaN;
}
