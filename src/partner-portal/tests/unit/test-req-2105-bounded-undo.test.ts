// REQ-2105: the portal holds at most 500 open undos.

import type { FastifyBaseLogger } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { createUndoRunner, MAX_OPEN_UNDOS } from '../../src/undo.js';

describe('req-2105-bounded-undo: AC-1 a lost create over the cap starts no undo', () => {
  it('logs the unconfirmed line at once, and takes undos again after a stop of the rest', async () => {
    expect(MAX_OPEN_UNDOS).toBe(500);
    const warn = vi.fn();
    const log = { warn, error: vi.fn() } as unknown as FastifyBaseLogger;
    const remove = vi.fn(async () => true);
    const target = { log, createOperation: 'createEndpoint', deleteOperation: 'deleteEndpoint', partnerId: 'app_1', remove };
    const undos = createUndoRunner([0, 60_000]);

    // After a timeout the first try waits, so each undo stays open.
    for (let i = 0; i < MAX_OPEN_UNDOS; i += 1) await undos.track({ ...target }).lost(true);
    expect(warn).not.toHaveBeenCalled();

    await undos.track({ ...target }).lost(false);
    expect(remove).not.toHaveBeenCalled();
    expect(warn.mock.calls).toEqual([
      [{ operation: 'createEndpoint', partnerId: 'app_1' }, 'webhook service create unconfirmed'],
    ]);

    await undos.stop();
    expect(remove).toHaveBeenCalledTimes(MAX_OPEN_UNDOS);
  });
});
