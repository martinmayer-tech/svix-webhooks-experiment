import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext } from '@playwright/test';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run the tests through playwright.config.ts.`);
  return value;
}

const svixUrl = (path: string) => `${required('SVIX_SERVER_URL').replace(/\/$/, '')}/api/v1${path}`;
const svixHeaders = () => ({ authorization: `Bearer ${required('DISPATCH_SVIX_TOKEN')}` });
const coreApiUrl = (path: string) => `${required('DISPATCH_CORE_API_URL')}${path}`;
const fakeUrl = (path: string) => `${required('DISPATCH_FAKE_AWS_URL')}${path}`;

export interface SvixEventType {
  name: string;
  schemas: Record<string, unknown> | null;
}

export interface SvixMessage {
  id: string;
  eventType: string;
  eventId: string | null;
  payload: { id: string; type: string; data: Record<string, unknown> };
  timestamp: string;
}

export interface EventDetail {
  id: string;
  type: string;
  occurredAt: string;
  data: Record<string, unknown>;
}

/** Every event type in Svix, with its schemas. */
export async function svixEventTypes(request: APIRequestContext): Promise<SvixEventType[]> {
  const response = await request.get(svixUrl('/event-type/?with_content=true&limit=250'), { headers: svixHeaders() });
  expect(response.status()).toBe(200);
  return ((await response.json()) as { data: SvixEventType[] }).data;
}

/** Creates one Svix application, standing in for one partner. Row 5 makes these for real. */
export async function createSvixApp(request: APIRequestContext, label: string): Promise<string> {
  const uid = `${label}-${randomUUID()}`;
  const response = await request.post(svixUrl('/app/'), { headers: svixHeaders(), data: { name: uid, uid } });
  expect(response.status()).toBe(201);
  return ((await response.json()) as { id: string }).id;
}

/** Deletes one application, so it takes no more events. */
export async function deleteSvixApp(request: APIRequestContext, appId: string): Promise<void> {
  const response = await request.delete(svixUrl(`/app/${appId}/`), { headers: svixHeaders() });
  expect(response.status()).toBe(204);
}

/** Every message in one application, newest first. */
export async function svixMessages(request: APIRequestContext, appId: string): Promise<SvixMessage[]> {
  const messages: SvixMessage[] = [];
  let iterator: string | null = null;
  for (;;) {
    const query: string = iterator === null ? '?limit=250' : `?limit=250&iterator=${iterator}`;
    const response = await request.get(svixUrl(`/app/${appId}/msg/${query}`), { headers: svixHeaders() });
    expect(response.status()).toBe(200);
    const page = (await response.json()) as { data: SvixMessage[]; iterator: string | null; done: boolean };
    messages.push(...page.data);
    if (page.done || page.iterator === null) return messages;
    iterator = page.iterator;
  }
}

/** Sends a write to core-api with the run's API key and checks its status. */
export async function coreApi(
  request: APIRequestContext,
  method: 'post' | 'patch' | 'delete',
  path: string,
  status: number,
  data?: unknown,
): Promise<Record<string, unknown> | undefined> {
  const response = await request[method](coreApiUrl(path), {
    headers: { 'x-api-key': required('DISPATCH_CORE_API_KEY') },
    ...(data === undefined ? {} : { data }),
  });
  expect(response.status(), `${method.toUpperCase()} ${path}`).toBe(status);
  return status === 204 ? undefined : ((await response.json()) as Record<string, unknown>);
}

/** Puts a raw body on the fake queue, as the rule would. Returns the enqueue time in epoch ms. */
export async function enqueueBody(request: APIRequestContext, body: string): Promise<number> {
  const response = await request.post(fakeUrl('/_enqueue'), { data: body, headers: { 'content-type': 'text/plain' } });
  expect(response.status()).toBe(200);
  return ((await response.json()) as { enqueuedAt: number }).enqueuedAt;
}

/** The number of messages still on the fake queue, visible or in flight. */
export async function queueDepth(request: APIRequestContext): Promise<number> {
  const response = await request.get(fakeUrl('/_queue'));
  return ((await response.json()) as { depth: number }).depth;
}

/** Wraps a detail in the EventBridge envelope that an SQS target receives. */
export function eventBridgeBody(detail: EventDetail): string {
  return JSON.stringify({
    version: '0',
    id: randomUUID(),
    'detail-type': detail.type,
    source: 'core-api',
    account: '000000000000',
    time: new Date().toISOString(),
    region: 'eu-west-2',
    resources: [],
    detail,
  });
}

/** A valid category.created detail with fresh ids. */
export function categoryCreated(): EventDetail {
  const now = new Date().toISOString();
  const id = randomUUID();
  return {
    id: randomUUID(),
    type: 'category.created',
    occurredAt: now,
    data: { id, name: `Category ${id}`, slug: `category-${id}`, createdAt: now, updatedAt: now },
  };
}

/** Calls `read` until `done` holds or the limit passes, then returns the last value. */
export async function pollUntil<T>(read: () => Promise<T>, done: (value: T) => boolean, limitMs: number): Promise<T> {
  const deadline = Date.now() + limitMs;
  let value = await read();
  while (!done(value) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    value = await read();
  }
  return value;
}

/** The 95th percentile by the nearest-rank method. */
export function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)] ?? Number.NaN;
}
