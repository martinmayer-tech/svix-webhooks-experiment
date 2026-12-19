import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';

// A test-only stand-in for the EventBridge `PutEvents` API. ADR-0011 picks it over LocalStack,
// because CI and this session have no Docker and no AWS account. The Mac run guide checks a real bus.

/** One `PutEvents` entry as the fake stored it, with the time it arrived. */
export interface RecordedEntry {
  EventId: string;
  Source: string;
  DetailType: string;
  Detail: string;
  EventBusName: string;
  /** The X-Ray header the entry carried, when it carried one (ADR-0027). */
  TraceHeader?: string;
  /** Milliseconds since the Unix epoch, from `Date.now()` in the fake process. */
  receivedAt: number;
}

const PUT_EVENTS_TARGET = 'AWSEvents.PutEvents';
const JSON_1_1 = 'application/x-amz-json-1.1';
const ENTRY_FIELDS = ['Source', 'DetailType', 'Detail', 'EventBusName'] as const;
// AWS caps one `PutEvents` call at 10 entries. The fake keeps the same cap.
const MAX_ENTRIES = 10;

function send(response: ServerResponse, status: number, body: unknown, contentType = 'application/json'): void {
  response.writeHead(status, { 'content-type': contentType });
  response.end(JSON.stringify(body));
}

// The SDK reads the error type from `__type` in a JSON 1.1 error body.
function awsError(response: ServerResponse, status: number, type: string, message: string): void {
  send(response, status, { __type: type, message }, JSON_1_1);
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Returns an error message, or `undefined` when the body is a valid `PutEvents` request. */
function checkPutEvents(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) {
    return 'The body must be a JSON object.';
  }
  const entries = (body as { Entries?: unknown }).Entries;
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > MAX_ENTRIES) {
    return `Entries must hold 1 to ${MAX_ENTRIES} items.`;
  }
  for (const [index, entry] of entries.entries()) {
    for (const field of ENTRY_FIELDS) {
      const value = (entry as Record<string, unknown> | null)?.[field];
      if (typeof value !== 'string' || value === '') {
        return `Entries.${index}.${field} must be a non-empty string.`;
      }
    }
    const traceHeader = (entry as Record<string, unknown>)['TraceHeader'];
    if (traceHeader !== undefined && typeof traceHeader !== 'string') {
      return `Entries.${index}.TraceHeader must be a string.`;
    }
  }
  return undefined;
}

/** Builds the fake. It holds its recorded entries and its fail count in memory. */
export function createFakeEventBridge(): Server {
  const recorded: RecordedEntry[] = [];
  let failuresLeft = 0;

  async function putEvents(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (request.headers['x-amz-target'] !== PUT_EVENTS_TARGET) {
      awsError(response, 400, 'UnknownOperationException', `Only ${PUT_EVENTS_TARGET} is supported.`);
      return;
    }
    if (!request.headers['content-type']?.startsWith(JSON_1_1)) {
      awsError(response, 400, 'SerializationException', `The content type must be ${JSON_1_1}.`);
      return;
    }
    // The fake does not check the SigV4 signature. The tests pass dummy keys, and the SDK owns signing.
    let body: unknown;
    try {
      body = JSON.parse(await readBody(request));
    } catch {
      awsError(response, 400, 'SerializationException', 'The body is not valid JSON.');
      return;
    }
    const problem = checkPutEvents(body);
    if (problem) {
      awsError(response, 400, 'ValidationException', problem);
      return;
    }
    // A forced failure records nothing, as a failed AWS call stores no event.
    if (failuresLeft > 0) {
      failuresLeft -= 1;
      awsError(response, 500, 'InternalException', 'The fake failed this call on request.');
      return;
    }
    const receivedAt = Date.now();
    const entries = (body as { Entries: Omit<RecordedEntry, 'EventId' | 'receivedAt'>[] }).Entries;
    const ids = entries.map((entry) => {
      const EventId = randomUUID();
      const { Source, DetailType, Detail, EventBusName, TraceHeader } = entry;
      recorded.push({
        EventId,
        Source,
        DetailType,
        Detail,
        EventBusName,
        ...(TraceHeader === undefined ? {} : { TraceHeader }),
        receivedAt,
      });
      return { EventId };
    });
    send(response, 200, { FailedEntryCount: 0, Entries: ids }, JSON_1_1);
  }

  async function route(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const url = new URL(request.url ?? '/', 'http://fake');
    const key = `${request.method} ${url.pathname}`;
    switch (key) {
      case 'POST /':
        await putEvents(request, response);
        return;
      // The routes below start with `_` and exist only for the tests. AWS has no such routes.
      case 'GET /_health':
        send(response, 200, { status: 'ok' });
        return;
      case 'GET /_events':
        send(response, 200, recorded);
        return;
      case 'DELETE /_events':
        recorded.length = 0;
        response.writeHead(204).end();
        return;
      case 'POST /_fail': {
        const count = Number(url.searchParams.get('count'));
        if (!Number.isInteger(count) || count < 0) {
          send(response, 400, { message: 'count must be a whole number of 0 or more.' });
          return;
        }
        failuresLeft = count;
        send(response, 200, { failuresLeft });
        return;
      }
      default:
        send(response, 404, { message: `No route for ${key}.` });
    }
  }

  return createServer((request, response) => {
    route(request, response).catch((error: unknown) => {
      send(response, 500, { message: error instanceof Error ? error.message : String(error) });
    });
  });
}

// Run as a script, the fake listens on loopback only. `playwright.config.ts` starts it this way.
const isEntry = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntry) {
  const port = Number(process.env['FAKE_EVENTBRIDGE_PORT'] ?? 4010);
  const server = createFakeEventBridge();
  server.listen(port, '127.0.0.1', () => {
    console.log(`fake EventBridge listening on http://127.0.0.1:${port}`);
  });
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => server.close(() => process.exit(0)));
  }
}
