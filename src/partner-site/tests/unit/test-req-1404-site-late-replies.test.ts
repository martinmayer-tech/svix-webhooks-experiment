// REQ-1404: each site reply counts only while its own request is the latest, and an error
// state cancels every open request.
//
// The page harness runs ../../public/app.js in node:vm with a fake document and a fake fetch.
// Each fetch call waits until the test answers it, so the test sets the order of the replies.

import { readFileSync } from 'node:fs';
import { runInContext, createContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const SCRIPT = readFileSync(new URL('../../public/app.js', import.meta.url), 'utf8');
const BFF_URL = 'http://127.0.0.1:3400';
const UNREACHABLE = 'The webhook service is not reachable.';
const STAMP = '2026-12-25T00:00:00.000Z';

const PAGE_IDS = [
  'sign-in',
  'token',
  'sign-out',
  'signed-in',
  'summary-total',
  'summary-last-received',
  'summary-counts',
  'type-filter',
  'refresh',
  'status',
  'webhook-rows',
  'older-page',
  'detail',
  'detail-id',
  'detail-data',
];

/** A fake element with the parts of the DOM that the page script uses. */
class FakeElement {
  textContent = '';
  hidden = false;
  value = '';
  type = '';
  readonly dataset: Record<string, string> = {};
  readonly attributes: Record<string, string> = {};
  children: FakeElement[] = [];
  private readonly listeners: Record<string, ((event: { preventDefault: () => void }) => unknown)[]> = {};

  constructor(readonly tagName: string) {}

  replaceChildren(...children: FakeElement[]): void {
    this.children = children;
  }

  append(...children: FakeElement[]): void {
    this.children.push(...children);
  }

  setAttribute(name: string, value: string): void {
    this.attributes[name] = value;
  }

  addEventListener(type: string, listener: (event: { preventDefault: () => void }) => unknown): void {
    (this.listeners[type] ??= []).push(listener);
  }

  fire(type: string): void {
    for (const listener of this.listeners[type] ?? []) listener({ preventDefault: () => undefined });
  }

  focus(): void {}
}

interface HeldCall {
  url: URL;
  answer: (status: number, body?: unknown) => void;
}

interface Page {
  byId: (id: string) => FakeElement;
  /** Takes the newest open call to the path, or fails the test if none is open. */
  take: (path: string) => HeldCall;
  open: () => HeldCall[];
  rows: () => FakeElement[];
}

function view(index: number, eventType = 'product.created') {
  const [resource, action] = eventType.split('.');
  return {
    id: `msg_${index}`,
    eventId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    eventType,
    occurredAt: STAMP,
    receivedAt: STAMP,
    data: { id: `sub${index}` },
    resource,
    action,
    subjectId: `sub${index}`,
  };
}

const SUMMARY = { total: 2, byEventType: { 'product.created': 2 }, lastReceivedAt: STAMP };
const TWO_ROWS = { data: [view(1), view(2)], nextCursor: null };
const ONE_CATEGORY_ROW = { data: [view(9, 'category.created')], nextCursor: null };

async function settle(): Promise<void> {
  for (let turn = 0; turn < 10; turn++) await new Promise((done) => setImmediate(done));
}

function loadPage(): Page {
  const elements = new Map(PAGE_IDS.map((id) => [id, new FakeElement(id)]));
  const byId = (id: string): FakeElement => {
    const element = elements.get(id);
    if (element === undefined) throw new Error(`no element ${id}`);
    return element;
  };
  byId('detail').hidden = true;
  byId('older-page').hidden = true;

  const held: HeldCall[] = [];
  const fetch = (target: string) =>
    new Promise((resolve) => {
      const call: HeldCall = {
        url: new URL(target, 'http://127.0.0.1:3500'),
        answer: (status, body) => {
          held.splice(held.indexOf(call), 1);
          resolve({ status, json: async () => body });
        },
      };
      held.push(call);
    });

  const document = { getElementById: byId, createElement: (tag: string) => new FakeElement(tag) };
  runInContext(SCRIPT, createContext({ document, fetch, URLSearchParams, AbortController, setTimeout, clearTimeout }));
  // The page reads nothing until the user signs in (ADR-0046).
  byId('token').value = 'sign-in-token-test-value';
  byId('sign-in').fire('submit');

  return {
    byId,
    take: (path) => {
      const call = held.findLast((candidate) => candidate.url.pathname === path);
      if (call === undefined) throw new Error(`no open call to ${path}`);
      return call;
    },
    open: () => [...held],
    rows: () => byId('webhook-rows').children,
  };
}

/** Loads the page and answers its first reads, so it shows the summary and two rows. */
async function shownPage(): Promise<Page> {
  const page = loadPage();
  await settle();
  page.take('/config.json').answer(200, { bffUrl: BFF_URL, eventTypes: ['product.created', 'category.created'] });
  await settle();
  page.take('/v1/summary').answer(200, SUMMARY);
  page.take('/v1/webhooks').answer(200, TWO_ROWS);
  await settle();
  expect(page.rows()).toHaveLength(2);
  expect(page.open()).toHaveLength(0);
  return page;
}

function rowIds(page: Page): string[] {
  return page.rows().map((row) => row.dataset['webhookId'] ?? '');
}

describe('req-1404-site-late-replies', () => {
  it('req-1404-site-late-replies: AC-1 a late failed list leaves the newer list', async () => {
    const page = await shownPage();
    page.byId('refresh').fire('click');
    await settle();
    page.take('/v1/summary').answer(200, SUMMARY);
    const heldList = page.take('/v1/webhooks');

    page.byId('type-filter').value = 'category.created';
    page.byId('type-filter').fire('change');
    await settle();
    const filtered = page.open().find((call) => call.url.searchParams.get('eventType') === 'category.created');
    expect(filtered).toBeDefined();
    filtered?.answer(200, ONE_CATEGORY_ROW);
    await settle();
    heldList.answer(502, {});
    await settle();

    expect(rowIds(page)).toEqual(['msg_9']);
    expect(page.byId('summary-total').textContent).toBe('2');
    expect(page.byId('status').textContent).toBe('');
  });

  it('req-1404-site-late-replies: AC-1 a late failed summary leaves the newer summary', async () => {
    const page = await shownPage();
    page.byId('refresh').fire('click');
    await settle();
    const olderSummary = page.take('/v1/summary');
    page.take('/v1/webhooks').answer(200, TWO_ROWS);
    page.byId('refresh').fire('click');
    await settle();
    page.take('/v1/summary').answer(200, { ...SUMMARY, total: 3 });
    page.take('/v1/webhooks').answer(200, TWO_ROWS);
    await settle();
    olderSummary.answer(502, {});
    await settle();

    expect(page.byId('summary-total').textContent).toBe('3');
    expect(page.rows()).toHaveLength(2);
    expect(page.byId('status').textContent).toBe('');
  });

  it('req-1404-site-late-replies: AC-2 a late detail never opens after an error', async () => {
    const page = await shownPage();
    page.rows()[0]?.children[5]?.children[0]?.fire('click');
    await settle();
    const heldDetail = page.take('/v1/webhooks/msg_1');

    page.byId('refresh').fire('click');
    await settle();
    page.take('/v1/summary').answer(502, {});
    page.take('/v1/webhooks').answer(502, {});
    await settle();
    heldDetail.answer(200, view(1));
    await settle();

    expect(page.byId('status').textContent).toBe(UNREACHABLE);
    expect(page.byId('detail').hidden).toBe(true);
    expect(page.byId('detail-id').textContent).toBe('');
  });

  it('req-1404-site-late-replies: AC-3 a late success never fills an error state, and a later refresh does', async () => {
    const page = await shownPage();
    page.byId('refresh').fire('click');
    await settle();
    const heldList = page.take('/v1/webhooks');
    page.take('/v1/summary').answer(502, {});
    await settle();
    heldList.answer(200, TWO_ROWS);
    await settle();

    expect(page.rows()).toHaveLength(0);
    expect(page.byId('status').textContent).toBe(UNREACHABLE);

    page.byId('refresh').fire('click');
    await settle();
    page.take('/v1/summary').answer(200, SUMMARY);
    page.take('/v1/webhooks').answer(200, TWO_ROWS);
    await settle();

    expect(page.rows()).toHaveLength(2);
    expect(page.byId('summary-total').textContent).toBe('2');
    expect(page.byId('status').textContent).toBe('');
  });

  it('req-1404-site-late-replies: AC-3 a late summary never fills an error state from a failed list', async () => {
    const page = await shownPage();
    page.byId('refresh').fire('click');
    await settle();
    const heldSummary = page.take('/v1/summary');
    page.take('/v1/webhooks').answer(502, {});
    await settle();
    heldSummary.answer(200, { ...SUMMARY, total: 5 });
    await settle();

    expect(page.byId('summary-total').textContent).toBe('');
    expect(page.byId('status').textContent).toBe(UNREACHABLE);
  });
});
