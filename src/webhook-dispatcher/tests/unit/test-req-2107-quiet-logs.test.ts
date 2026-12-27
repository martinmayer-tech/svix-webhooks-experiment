// REQ-2107 (dispatcher part): each odd router error leaves one line with its code.

import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { sendRouterError } from '../../src/app.js';

function answer(statusCode: number, code: string) {
  const error = vi.fn();
  const reply = { code: vi.fn().mockReturnThis(), header: vi.fn().mockReturnThis(), send: vi.fn().mockReturnThis() };
  const fault = Object.assign(new Error('MARKER in the path'), { statusCode, code });
  sendRouterError(fault as FastifyError, { log: { error } } as unknown as FastifyRequest, reply as unknown as FastifyReply);
  return { error, reply };
}

describe('req-2107-quiet-logs: AC-2 the dispatcher logs an odd router error', () => {
  it('answers 404 and logs the code only', () => {
    const { error, reply } = answer(500, 'FST_ERR_ASYNC_CONSTRAINT');
    expect(reply.code).toHaveBeenCalledWith(404);
    expect(error.mock.calls).toEqual([[{ code: 'FST_ERR_ASYNC_CONSTRAINT' }, 'router error']]);
  });

  it('logs nothing for a bad URL', () => {
    const { error, reply } = answer(400, 'FST_ERR_BAD_URL');
    expect(reply.code).toHaveBeenCalledWith(400);
    expect(error).not.toHaveBeenCalled();
  });
});
