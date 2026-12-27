// The stop rule (ADR-0041). Each service keeps its own copy, since no service imports another.
import type { ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import type { FastifyInstance } from 'fastify';

/** With no request open for this long after a stop starts, every remaining socket closes. */
const QUIET_MS = 250;
/** Every socket closes this long after a stop starts, whatever it carries. */
const LIMIT_MS = 8000;

/** Lets an open request finish on a stop, and never waits for an idle or silent socket. */
export function addStopRule(app: FastifyInstance): void {
  /** The replies each socket still owes, in the order of its requests. An idle socket keeps an empty set. */
  const open = new Map<Socket, Set<ServerResponse>>();
  /** Every TCP socket. Over TLS, Node lists a socket only after its handshake, so one can stay silent unseen. */
  const sockets = new Set<Socket>();
  let stopping = false;
  let quiet: NodeJS.Timeout | undefined;
  let limit: NodeJS.Timeout | undefined;

  app.server.on('connection', (socket) => {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
  });

  const closeSockets = () => {
    app.server.closeAllConnections();
    for (const socket of sockets) socket.destroy();
  };
  const waitForQuiet = () => {
    clearTimeout(quiet);
    if (!stopping) return;
    const idle = [...open.values()].every((replies) => replies.size === 0);
    if (idle) quiet = setTimeout(closeSockets, QUIET_MS).unref();
  };

  /** Only the last reply closes the socket. An earlier one would drop the replies behind it. */
  const markLast = (replies: Set<ServerResponse>) => {
    const last = [...replies].at(-1);
    for (const reply of replies) {
      if (reply.headersSent) continue;
      if (reply === last) reply.setHeader('connection', 'close');
      else reply.removeHeader('connection');
    }
  };

  // This runs before the Fastify listener, which can answer a router error at once.
  app.server.prependListener('request', (request, response) => {
    const { socket } = request;
    let replies = open.get(socket);
    if (replies === undefined) {
      replies = new Set();
      open.set(socket, replies);
      // One listener for each socket, not for each request. A pipelined reply that never reached
      // its socket emits no `close` of its own.
      socket.once('close', () => {
        open.delete(socket);
        waitForQuiet();
      });
    }
    const owed = replies;
    owed.add(response);
    clearTimeout(quiet);
    if (stopping) markLast(owed);
    response.once('close', () => {
      owed.delete(response);
      waitForQuiet();
    });
  });

  app.addHook('preClose', async () => {
    stopping = true;
    for (const replies of open.values()) markLast(replies);
    limit = setTimeout(closeSockets, LIMIT_MS).unref();
    waitForQuiet();
  });
  app.addHook('onClose', async () => {
    clearTimeout(quiet);
    clearTimeout(limit);
  });
}
