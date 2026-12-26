// The stop rule (ADR-0041). Each service keeps its own copy, since no service imports another.
import type { FastifyInstance } from 'fastify';

/** With no request open for this long after a stop starts, every remaining socket closes. */
const QUIET_MS = 250;
/** Every socket closes this long after a stop starts, whatever it carries. */
const LIMIT_MS = 8000;

/** Lets an open request finish on a stop, and never waits for an idle or silent socket. */
export function addStopRule(app: FastifyInstance): void {
  let stopping = false;
  let open = 0;
  let quiet: NodeJS.Timeout | undefined;
  let limit: NodeJS.Timeout | undefined;

  const closeSockets = () => app.server.closeAllConnections();
  const waitForQuiet = () => {
    clearTimeout(quiet);
    if (stopping && open === 0) quiet = setTimeout(closeSockets, QUIET_MS).unref();
  };

  app.server.on('request', (_request, response) => {
    open += 1;
    clearTimeout(quiet);
    response.once('close', () => {
      open -= 1;
      waitForQuiet();
    });
  });

  app.addHook('preClose', async () => {
    stopping = true;
    limit = setTimeout(closeSockets, LIMIT_MS).unref();
    waitForQuiet();
  });
  app.addHook('onSend', async (_request, reply) => {
    if (stopping) reply.header('connection', 'close');
  });
  app.addHook('onClose', async () => {
    clearTimeout(quiet);
    clearTimeout(limit);
  });
}
