import { describe, expect, it } from 'vitest';
import { EVENT_TYPES, loadSchema } from '@svix-webhooks-experiment/api-events';
import {
  registerEventTypes,
  type EventTypeApi,
  type EventTypeBody,
} from '../../src/registry.js';

interface Call {
  op: 'create' | 'update';
  name: string;
  body: EventTypeBody;
}

function conflict(): Error {
  return Object.assign(new Error('conflict'), { code: 409 });
}

// A fake Svix event type API. `createError` returns the error to throw for a create call, or undefined to succeed.
function fakeEventTypeApi(createError: (name: string) => unknown = () => undefined) {
  const calls: Call[] = [];
  const api: EventTypeApi = {
    async create(body) {
      calls.push({ op: 'create', name: body.name, body });
      const error = createError(body.name);
      if (error !== undefined) throw error;
    },
    async update(name, body) {
      calls.push({ op: 'update', name, body });
    },
  };
  return { api, calls };
}

function fakeSleep() {
  const waits: number[] = [];
  const sleep = async (ms: number): Promise<void> => {
    waits.push(ms);
  };
  return { sleep, waits };
}

describe('req-301-event-type-registry: registry upserts the 11 event types', () => {
  it('req-301-event-type-registry: AC-1 first start creates 11 types, one per EVENT_TYPES entry, each with its schema under schemas["1"]', async () => {
    const { api, calls } = fakeEventTypeApi();
    const { sleep } = fakeSleep();

    await registerEventTypes(api, { sleep });

    expect(calls).toHaveLength(11);
    expect(calls.every((call) => call.op === 'create')).toBe(true);
    expect(calls.map((call) => call.name)).toEqual([...EVENT_TYPES]);
    for (const type of EVENT_TYPES) {
      const call = calls.find((c) => c.name === type);
      expect(call?.body.schemas['1']).toEqual(loadSchema(type));
    }
  });

  it('req-301-event-type-registry: AC-2 restart updates all 11 types with the same body and resolves', async () => {
    const { api, calls } = fakeEventTypeApi(() => conflict());
    const { sleep, waits } = fakeSleep();

    await expect(registerEventTypes(api, { sleep })).resolves.toBeUndefined();

    const creates = calls.filter((call) => call.op === 'create');
    const updates = calls.filter((call) => call.op === 'update');
    expect(creates).toHaveLength(11);
    expect(updates).toHaveLength(11);
    expect(waits).toEqual([]);
    for (const update of updates) {
      const created = creates.find((call) => call.name === update.name);
      expect(update.body).toEqual(created?.body);
    }
  });

  it('req-301-event-type-registry: AC-3 an unreachable Svix tries 5 times with waits of 500, 1000, 2000 and 4000 ms, then rejects with an error that names no token', async () => {
    const { api, calls } = fakeEventTypeApi(() => new Error('fetch failed'));
    const { sleep, waits } = fakeSleep();

    let thrown: unknown;
    try {
      await registerEventTypes(api, { sleep });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Error);
    expect(calls.filter((call) => call.op === 'create')).toHaveLength(5);
    expect(waits).toEqual([500, 1000, 2000, 4000]);
    expect((thrown as Error).message).not.toContain('sentinel-token-value');
  });

  it('req-301-event-type-registry: each type carries a one-line description', async () => {
    const { api, calls } = fakeEventTypeApi();
    const { sleep } = fakeSleep();

    await registerEventTypes(api, { sleep });

    for (const call of calls) {
      expect(call.body.description.trim().length).toBeGreaterThan(0);
      expect(call.body.description).not.toMatch(/[\r\n]/);
    }
  });

  it('req-301-event-type-registry: a non-409 error on create fails the whole attempt and the registry retries the run', async () => {
    let failuresLeft = 1;
    const { api, calls } = fakeEventTypeApi(() => {
      if (failuresLeft > 0) {
        failuresLeft -= 1;
        return new Error('503 service unavailable');
      }
      return undefined;
    });
    const { sleep, waits } = fakeSleep();

    await registerEventTypes(api, { sleep });

    expect(waits).toEqual([500]);
    expect(calls.filter((call) => call.op === 'create')).toHaveLength(12);
  });
});
