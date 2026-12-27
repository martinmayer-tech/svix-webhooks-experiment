// REQ-1507: each page fetch ends after 10 s with no full reply, and the page then shows its error text.
//
// The page harness runs ../../public/app.js in node:vm with a fake document, a fake fetch, and a
// fake clock. An open call rejects only when its own signal aborts, as a browser fetch does.

import { readFileSync } from 'node:fs';
import { runInContext, createContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const SCRIPT = readFileSync(new URL('../../public/app.js', import.meta.url), 'utf8');
const LOADING = 'Loading webhooks.';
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

/** A clock that moves only when the test says so. */
class FakeClock {
  private now = 0;
  private lastId = 0;
  private readonly timers = new Map<number, { at: number; run: () => void }>();

  readonly setTimeout = (run: () => void, ms: number): number => {
    this.timers.set(++this.lastId, { at: this.now + ms, run });
    return this.lastId;
  };

  readonly clearTimeout = (id: number): void => {
    this.timers.delete(id);
  };

  openTimers(): number {
    return this.timers.size;
  }

  async advance(ms: number): Promise<void> {
    this.now += ms;
    for (const [id, timer] of [...this.timers]) {
      if (timer.at > this.now) continue;
      this.timers.delete(id);
      timer.run();
    }
    await settle();
  }
}

interface OpenCall {
  url: URL;
  signal: AbortSignal | undefined;
  answer: (status: number, body?: unknown) => void;
  /** Sends status 200 and holds the body until the signal aborts. */
  answerHeadersOnly: () => void;
}

function view(index: number) {
  return {
    id: `msg_${index}`,
    eventId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    eventType: 'product.created',
    occurredAt: STAMP,
    receivedAt: STAMP,
    data: { id: `sub${index}` },
    resource: 'product',
    action: 'created',
    subjectId: `sub${index}`,
  };
}

const CONFIG = { bffUrl: 'http://127.0.0.1:3400', eventTypes: ['product.created', 'category.created'] };
const SUMMARY = { total: 2, byEventType: { 'product.created': 2 }, lastReceivedAt: STAMP };
const TWO_ROWS = { data: [view(1), view(2)], nextCursor: null };
const ONE_ROW_AND_OLDER = { data: [view(3)], nextCursor: 'older' };

async function settle(): Promise<void> {
  for (let turn = 0; turn < 10; turn++) await new Promise((done) => setImmediate(done));
}

/** A promise that settles only when the signal aborts. */
function heldUntilAbort(signal: AbortSignal | undefined): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(signal.reason));
  });
}

async function loadPage() {
  const elements = new Map(PAGE_IDS.map((id) => [id, new FakeElement(id)]));
  const byId = (id: string): FakeElement => {
    const element = elements.get(id);
    if (element === undefined) throw new Error(`no element ${id}`);
    return element;
  };
  byId('detail').hidden = true;
  byId('older-page').hidden = true;

  const clock = new FakeClock();
  const calls: OpenCall[] = [];
  const fetch = (target: string, options: { signal?: AbortSignal }) => {
    const { signal } = options;
    const reply = new Promise((resolve) => {
      const take = () => calls.splice(calls.indexOf(call), 1);
      const call: OpenCall = {
        url: new URL(target, 'http://127.0.0.1:3500'),
        signal,
        answer: (status, body) => {
          take();
          resolve({ status, json: async () => body });
        },
        answerHeadersOnly: () => {
          take();
          resolve({ status: 200, json: () => heldUntilAbort(signal) });
        },
      };
      calls.push(call);
    });
    return Promise.race([reply, heldUntilAbort(signal)]);
  };

  const document = { getElementById: byId, createElement: (tag: string) => new FakeElement(tag) };
  const { setTimeout, clearTimeout } = clock;
  runInContext(SCRIPT, createContext({ document, fetch, URLSearchParams, AbortController, setTimeout, clearTimeout }));
  // The page reads nothing until the user signs in (ADR-0046).
  byId('token').value = 'sign-in-token-test-value';
  byId('sign-in').fire('submit');
  await settle();

  return {
    clock,
    byId,
    status: () => byId('status').textContent,
    rowIds: () => byId('webhook-rows').children.map((row) => row.dataset['webhookId']),
    /** Takes the newest open call to the path, or fails the test if none is open. */
    take: (path: string): OpenCall => {
      const call = calls.findLast((candidate) => candidate.url.pathname === path && candidate.signal?.aborted !== true);
      if (call === undefined) throw new Error(`no open call to ${path}`);
      return call;
    },
    /** How many calls to the path have no reply and no abort. */
    openCount: (path: string): number =>
      calls.filter((call) => call.url.pathname === path && call.signal?.aborted !== true).length,
    filterBy: async (eventType: string) => {
      byId('type-filter').value = eventType;
      byId('type-filter').fire('change');
      await settle();
    },
    click: async (id: string) => {
      byId(id).fire('click');
      await settle();
    },
    openFirstRow: async () => {
      byId('webhook-rows').children[0]?.children[5]?.children[0]?.fire('click');
      await settle();
    },
  };
}

type Page = Awaited<ReturnType<typeof loadPage>>;

/** Answers the open summary and list calls. */
async function answerReads(page: Page, list: unknown = TWO_ROWS): Promise<void> {
  page.take('/v1/summary').answer(200, SUMMARY);
  page.take('/v1/webhooks').answer(200, list);
  await settle();
}

async function shownPage(list: unknown = TWO_ROWS): Promise<Page> {
  const page = await loadPage();
  page.take('/config.json').answer(200, CONFIG);
  await settle();
  await answerReads(page, list);
  expect(page.status()).toBe('');
  return page;
}

function expectErrorState(page: Page): void {
  expect(page.status()).toBe(UNREACHABLE);
  expect(page.rowIds()).toEqual([]);
  expect(page.byId('summary-total').textContent).toBe('');
  expect(page.byId('detail').hidden).toBe(true);
  expect(page.clock.openTimers()).toBe(0);
}

describe('req-1507-site-fetch-limit', () => {
  it('req-1507-site-fetch-limit: AC-1 a held refresh shows the error text at 10 s and not at 9.9 s', async () => {
    const page = await shownPage();
    await page.click('refresh');
    await page.clock.advance(9900);
    expect(page.status()).toBe(LOADING);
    await page.clock.advance(100);
    expectErrorState(page);
  });

  it('req-1507-site-fetch-limit: AC-1 a refresh after the timeout fills the page again', async () => {
    const page = await shownPage();
    await page.click('refresh');
    await page.clock.advance(10_000);
    await page.click('refresh');
    expect(page.status()).toBe(LOADING);
    await answerReads(page);
    expect(page.status()).toBe('');
    expect(page.rowIds()).toEqual(['msg_1', 'msg_2']);
  });

  it('req-1507-site-fetch-limit: AC-1 a held older page and a held detail end too', async () => {
    const older = await shownPage(ONE_ROW_AND_OLDER);
    await older.click('older-page');
    expect(older.take('/v1/webhooks').url.searchParams.get('cursor')).toBe('older');
    await older.clock.advance(10_000);
    expectErrorState(older);

    const detail = await shownPage();
    await detail.openFirstRow();
    detail.take('/v1/webhooks/msg_1');
    await detail.clock.advance(10_000);
    expectErrorState(detail);
  });

  it('req-1507-site-fetch-limit: AC-2 a held config and a config with a stalled body show the error text', async () => {
    for (const stalledBody of [false, true]) {
      const page = await loadPage();
      if (stalledBody) page.take('/config.json').answerHeadersOnly();
      await page.clock.advance(9900);
      expect(page.status()).toBe(LOADING);
      await page.clock.advance(100);
      expectErrorState(page);
    }
  });

  it('req-1507-site-fetch-limit: AC-2 a list, a summary, and a detail with a stalled body show the error text', async () => {
    for (const path of ['/v1/webhooks', '/v1/summary', '/v1/webhooks/msg_1']) {
      const page = await shownPage();
      if (path === '/v1/webhooks/msg_1') {
        await page.openFirstRow();
      } else {
        await page.click('refresh');
        const other = path === '/v1/summary' ? '/v1/webhooks' : '/v1/summary';
        page.take(other).answer(200, path === '/v1/summary' ? TWO_ROWS : SUMMARY);
      }
      page.take(path).answerHeadersOnly();
      await page.clock.advance(9900);
      expect(page.status(), path).not.toBe(UNREACHABLE);
      await page.clock.advance(100);
      expectErrorState(page);
    }
  });

  it('req-1507-site-fetch-limit: AC-3 replies at 9 s stay on show and leave no timer', async () => {
    const page = await shownPage();
    await page.click('refresh');
    await page.clock.advance(9000);
    expect(page.clock.openTimers()).toBe(2);
    await answerReads(page);
    expect(page.clock.openTimers()).toBe(0);
    await page.clock.advance(10_000);
    expect(page.status()).toBe('');
    expect(page.rowIds()).toEqual(['msg_1', 'msg_2']);
  });

  it('req-1507-site-fetch-limit: AC-3 a failed reply leaves no timer', async () => {
    const page = await shownPage();
    await page.click('refresh');
    page.take('/v1/summary').answer(502, {});
    page.take('/v1/webhooks').answer(502, {});
    await settle();
    expectErrorState(page);
  });

  it('req-1507-site-fetch-limit: an older request that times out changes nothing (REQ-1404)', async () => {
    const page = await shownPage();
    await page.click('refresh');
    await page.openFirstRow();
    await page.clock.advance(5000);
    await page.click('refresh');
    await answerReads(page);
    await page.openFirstRow();
    page.take('/v1/webhooks/msg_1').answer(200, view(1));
    await page.clock.advance(5000);

    expect(page.clock.openTimers()).toBe(0);
    expect(page.status()).toBe('');
    expect(page.rowIds()).toEqual(['msg_1', 'msg_2']);
    expect(page.byId('summary-total').textContent).toBe('2');
    expect(page.byId('detail').hidden).toBe(false);
  });

  it('req-1507-site-fetch-limit: a timeout after an error state leaves the newer load in place (REQ-1404)', async () => {
    const page = await shownPage();
    await page.click('refresh');
    await page.clock.advance(5000);
    page.take('/v1/summary').answer(502, {});
    await settle();
    expect(page.status()).toBe(UNREACHABLE);
    await page.click('refresh');
    await page.clock.advance(5000);
    expect(page.status()).toBe(LOADING);
    await answerReads(page);
    expect(page.rowIds()).toEqual(['msg_1', 'msg_2']);
  });

  /** Fails the call the way the case names, with 5 s already gone on the fake clock. */
  const FAILURES: [string, (page: Page, call: OpenCall) => Promise<void>][] = [
    ['times out', (page) => page.clock.advance(5000)],
    [
      'gets a late 502',
      async (_page, call) => {
        call.answer(502, {});
        await settle();
      },
    ],
  ];

  for (const [label, fail] of FAILURES) {
    it(`req-1507-site-fetch-limit: a summary that ${label} leaves the list of a newer filter change`, async () => {
      const page = await shownPage();
      await page.click('refresh');
      const summary = page.take('/v1/summary');
      await page.clock.advance(5000);
      await page.filterBy('product.created');
      page.take('/v1/webhooks').answer(200, ONE_ROW_AND_OLDER);
      await settle();
      await fail(page, summary);

      expect(page.status()).toBe('');
      expect(page.rowIds()).toEqual(['msg_3']);
      expect(page.byId('older-page').hidden).toBe(false);
      expect(page.byId('summary-total').textContent).toBe('2');
    });

    it(`req-1507-site-fetch-limit: a summary that ${label} leaves a newer list call open`, async () => {
      const page = await shownPage();
      await page.click('refresh');
      const summary = page.take('/v1/summary');
      await page.clock.advance(5000);
      await page.filterBy('product.created');
      await fail(page, summary);
      expect(page.status()).toBe(LOADING);
      page.take('/v1/webhooks').answer(200, ONE_ROW_AND_OLDER);
      await settle();
      expect(page.status()).toBe('');
      expect(page.rowIds()).toEqual(['msg_3']);
    });

    it(`req-1507-site-fetch-limit: a detail that ${label} leaves the list of a newer refresh`, async () => {
      const page = await shownPage();
      await page.openFirstRow();
      const detail = page.take('/v1/webhooks/msg_1');
      await page.clock.advance(5000);
      await page.click('refresh');
      await answerReads(page);
      await fail(page, detail);
      expect(page.status()).toBe('');
      expect(page.rowIds()).toEqual(['msg_1', 'msg_2']);
    });

    it(`req-1507-site-fetch-limit: a current summary that ${label} after its list still shows the error text`, async () => {
      const page = await shownPage();
      await page.click('refresh');
      const summary = page.take('/v1/summary');
      page.take('/v1/webhooks').answer(200, TWO_ROWS);
      await page.clock.advance(5000);
      await fail(page, summary);
      expectErrorState(page);
    });
  }

  it('req-1507-site-fetch-limit: a summary that succeeds after a filter change still shows', async () => {
    const page = await shownPage();
    await page.click('refresh');
    await page.filterBy('product.created');
    page.take('/v1/summary').answer(200, { ...SUMMARY, total: 5 });
    await settle();
    expect(page.byId('summary-total').textContent).toBe('5');
  });

  for (const failure of ['times out', 'gets a 502']) {
    it(`req-1507-site-fetch-limit: Refresh loads the page after the config ${failure}`, async () => {
      const page = await loadPage();
      if (failure === 'times out') await page.clock.advance(10_000);
      else page.take('/config.json').answer(502, {});
      await settle();
      expectErrorState(page);

      await page.click('refresh');
      await page.click('refresh');
      await page.click('refresh');
      expect(page.status()).toBe(LOADING);
      expect(page.openCount('/config.json')).toBe(1);
      page.take('/config.json').answer(200, CONFIG);
      await settle();
      expect(page.openCount('/v1/summary')).toBe(1);
      expect(page.openCount('/v1/webhooks')).toBe(1);
      await answerReads(page);
      expect(page.status()).toBe('');
      expect(page.rowIds()).toEqual(['msg_1', 'msg_2']);
      expect(page.byId('type-filter').children.map((option) => option.value)).toEqual(CONFIG.eventTypes);

      // Each control holds one listener, and a later refresh reads no config.
      await page.click('refresh');
      expect(page.openCount('/config.json')).toBe(0);
      expect(page.openCount('/v1/webhooks')).toBe(1);
      await answerReads(page, ONE_ROW_AND_OLDER);
      await page.click('older-page');
      expect(page.openCount('/v1/webhooks')).toBe(1);
      page.take('/v1/webhooks').answer(200, TWO_ROWS);
      await settle();
      await page.filterBy('product.created');
      expect(page.openCount('/v1/webhooks')).toBe(1);
    });
  }

  it('req-1507-site-fetch-limit: a second config failure shows the error text, and Refresh still works', async () => {
    const page = await loadPage();
    await page.clock.advance(10_000);
    await page.click('refresh');
    await page.clock.advance(10_000);
    expectErrorState(page);
    await page.click('refresh');
    page.take('/config.json').answer(200, CONFIG);
    await settle();
    await answerReads(page);
    expect(page.rowIds()).toEqual(['msg_1', 'msg_2']);
  });

  it('req-1507-site-fetch-limit: a click during the first config load starts no second load', async () => {
    const page = await loadPage();
    await page.click('refresh');
    expect(page.openCount('/config.json')).toBe(1);
  });
});
