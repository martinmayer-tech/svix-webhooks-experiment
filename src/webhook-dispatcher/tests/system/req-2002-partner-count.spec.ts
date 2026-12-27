// REQ-2002: the dispatch delay stays under 2 s at a measured partner count (ADR-0049).
import { expect, test } from '@playwright/test';
import {
  categoryCreated,
  createSvixApp,
  deleteSvixApp,
  enqueueBody,
  eventBridgeBody,
  p95,
  pollUntil,
  svixMessages,
} from './support.js';

const PARTNERS = Number(process.env['DISPATCH_LOAD_PARTNERS'] ?? 100);
const RATE = Number(process.env['DISPATCH_LOAD_RATE'] ?? 5);
const SECONDS = 5;
const DELAY_LIMIT_MS = 2000;
const SAMPLED = 10;

const apps: string[] = [];

// The next spec measures a delay too, and these partners would add to it.
test.afterAll(async ({ request }) => {
  for (const app of apps) await deleteSvixApp(request, app);
});

test(`req-2002-partner-count AC-1: ${PARTNERS} partners at ${RATE} events a second get each event in under 2 s at p95`, async ({
  request,
}) => {
  while (apps.length < PARTNERS) {
    const batch = Math.min(10, PARTNERS - apps.length);
    apps.push(...(await Promise.all(Array.from({ length: batch }, () => createSvixApp(request, 'partner-load')))));
  }

  // The events leave on a fixed clock, so a slow dispatcher cannot slow the load.
  const queuedAt = new Map<string, number>();
  const start = performance.now();
  await Promise.all(
    Array.from({ length: RATE * SECONDS }, async (_, n) => {
      await new Promise((resolve) => setTimeout(resolve, start + (n * 1000) / RATE - performance.now()));
      const event = categoryCreated();
      queuedAt.set(event.id, await enqueueBody(request, eventBridgeBody(event)));
    }),
  );

  const step = Math.max(1, Math.floor(apps.length / SAMPLED));
  const delays: number[] = [];
  for (const app of apps.filter((_, n) => n % step === 0)) {
    const messages = await pollUntil(
      async () => (await svixMessages(request, app)).filter((message) => queuedAt.has(message.eventId ?? '')),
      (found) => found.length === queuedAt.size,
      20_000,
    );
    expect(messages, app).toHaveLength(queuedAt.size);
    for (const message of messages) delays.push(Date.parse(message.timestamp) - queuedAt.get(message.eventId!)!);
  }
  const delayP95 = p95(delays);
  console.log(`dispatch delay p95: ${delayP95} ms, max ${Math.max(...delays)} ms, ${PARTNERS} partners, ${RATE} events a second`);
  expect(delayP95).toBeLessThan(DELAY_LIMIT_MS);
});
