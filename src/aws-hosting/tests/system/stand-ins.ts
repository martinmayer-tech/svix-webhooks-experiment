// Runs in a container of the test network. It answers for Amazon EventBridge, Amazon SQS, AWS X-Ray, and the
// load balancer, each at its real host name on port 443.
import { readFileSync } from 'node:fs';
import { createServer as createControl, type IncomingMessage, type ServerResponse } from 'node:http';
import { createServer, request as send } from 'node:https';
import { createFakeAws, type Archive, type DeadLetters } from '../../../webhook-dispatcher/tests/system/fake-aws.js';

/** The balancer rules: a host name, and the address of the target. */
const rules = JSON.parse(process.env['RULES'] ?? '{}') as Record<string, { host: string; port: number }>;
const fakeAws = createFakeAws(JSON.parse(process.env['DEAD_LETTERS'] ?? '{}') as DeadLetters, (JSON.parse(process.env['ARCHIVE'] ?? 'null') as Archive | null) ?? undefined);
/** The X-Ray segments, as the collector sent them. */
const segments: unknown[] = [];
let isBusDown = false;

async function readBody(incoming: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

/** Sends a call on as an Application Load Balancer does: TLS with no certificate check, and the caller at the end of the list. */
function balance(incoming: IncomingMessage, reply: ServerResponse): void {
  const target = rules[String(incoming.headers.host).split(':')[0] ?? ''];
  if (target === undefined) {
    reply.writeHead(404).end();
    return;
  }
  const caller = incoming.socket.remoteAddress?.replace('::ffff:', '') ?? '';
  const listed = incoming.headers['x-forwarded-for'];
  const headers = { ...incoming.headers, 'x-forwarded-for': listed === undefined ? caller : `${String(listed)}, ${caller}` };
  const forward = send({ ...target, method: incoming.method, path: incoming.url, headers, rejectUnauthorized: false, agent: false }, (answer) => {
    reply.writeHead(answer.statusCode ?? 502, answer.headers);
    answer.pipe(reply);
  });
  // The balancer answers 503 at once when a service has no running task. Here an absent task takes no connection.
  const absent = setTimeout(() => forward.destroy(), 1_000);
  forward.on('socket', (socket) => socket.once('secureConnect', () => clearTimeout(absent)));
  forward.on('error', () => (reply.headersSent ? reply.destroy() : reply.writeHead(503).end()));
  incoming.pipe(forward);
}

async function takeSegments(incoming: IncomingMessage, reply: ServerResponse): Promise<void> {
  const body = JSON.parse(await readBody(incoming)) as { TraceSegmentDocuments?: string[] };
  segments.push(...(body.TraceSegmentDocuments ?? []).map((text) => JSON.parse(text) as unknown));
  reply.writeHead(200, { 'content-type': 'application/json' }).end('{"UnprocessedTraceSegments":[]}');
}

createServer({ cert: readFileSync('/stand-ins/cert.pem'), key: readFileSync('/stand-ins/key.pem') }, (incoming, reply) => {
  const [service] = String(incoming.headers.host).split('.');
  if (!String(incoming.headers.host).endsWith('.amazonaws.com')) balance(incoming, reply);
  else if (service === 'xray') takeSegments(incoming, reply).catch(() => reply.writeHead(400).end());
  else if (service === 'events' && isBusDown) reply.writeHead(503).end();
  else fakeAws.emit('request', incoming, reply);
}).listen(443, '0.0.0.0');

// The test reads the segments and the queues here, and turns the bus off and on. AWS has no such port.
createControl((incoming, reply) => {
  if (incoming.url?.startsWith('/_')) return void fakeAws.emit('request', incoming, reply);
  if (incoming.url === '/bus/down') isBusDown = true;
  if (incoming.url === '/bus/up') isBusDown = false;
  reply.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(segments));
}).listen(8081, '0.0.0.0');
