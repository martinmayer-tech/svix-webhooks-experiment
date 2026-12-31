import { createHash, randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';

// A test-only stand-in for an EventBridge bus whose rule targets an SQS queue (ADR-0013).
// `core-api` sends `PutEvents` here, and the dispatcher long-polls the same queue with the SQS JSON protocol.
// CI and this session have no AWS account. The Mac run guide checks a real bus, rule, and queue.

const JSON_1_1 = 'application/x-amz-json-1.1';
const JSON_1_0 = 'application/x-amz-json-1.0';
const PUT_EVENTS = 'AWSEvents.PutEvents';
const SQS_PREFIX = 'AmazonSQS.';
// AWS caps PutEvents and ReceiveMessage at 10 items. The fake keeps both caps.
const MAX_ITEMS = 10;
// A short visibility timeout lets a test see a kept message return without a long wait.
const VISIBILITY_MS = 2000;
const POLL_STEP_MS = 25;

interface QueuedMessage {
  MessageId: string;
  Body: string;
  enqueuedAt: number;
  /** Epoch ms before which a receive skips this message. */
  visibleAt: number;
  receiptHandle?: string;
  receiveCount: number;
  /** The `PutEvents` entry's `TraceHeader`, returned as the `AWSTraceHeader` system attribute. */
  traceHeader?: string;
}

function send(response: ServerResponse, status: number, body: unknown, contentType = 'application/json'): void {
  response.writeHead(status, { 'content-type': contentType });
  response.end(JSON.stringify(body));
}

// The SDK reads the error type from `__type` in a JSON error body.
function awsError(response: ServerResponse, contentType: string, status: number, type: string, message: string): void {
  send(response, status, { __type: type, message }, contentType);
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

function md5(text: string): string {
  return createHash('md5').update(text, 'utf8').digest('hex');
}

/** True when a receive names `AWSTraceHeader` or `All` in `MessageSystemAttributeNames`, as AWS reads it. */
function asksForTraceHeader(names: unknown): boolean {
  return Array.isArray(names) && (names.includes('AWSTraceHeader') || names.includes('All'));
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** The redrive policy of the queue. After `maxReceiveCount` receives, a message moves to the dead-letter queue. */
export interface DeadLetters {
  queueUrl: string;
  maxReceiveCount: number;
  /** How long a receive hides a message, when the call names no time. The default is 2 s. */
  visibilityMs?: number;
  /** The address of the dead-letter queue, then the one of the queue. A move takes no other pair. */
  arns: [string, string];
}

/** The archive of the bus. A replay takes no other addresses. */
export interface Archive {
  archiveArn: string;
  busArn: string;
  ruleArn: string;
}

// The dispatcher keeps an event that it refuses, so each queue needs an end for it (ADR-0068).
const STANDALONE: DeadLetters = { queueUrl: '', maxReceiveCount: 20, arns: ['', ''] };

/** Builds the fake. The queues live in memory. */
export function createFakeAws(deadLetters: DeadLetters = STANDALONE, archive?: Archive): Server {
  const archived: { at: number; entry: Record<string, string> }[] = [];
  const replays: { ReplayName: string; State: string }[] = [];
  const queue: QueuedMessage[] = [];
  const dead: QueuedMessage[] = [];
  const moves: { Status: string; ApproximateNumberOfMessagesMoved: number }[] = [];

  function enqueue(body: string, traceHeader?: string): QueuedMessage {
    const now = Date.now();
    const message: QueuedMessage = {
      MessageId: randomUUID(),
      Body: body,
      enqueuedAt: now,
      visibleAt: now,
      receiveCount: 0,
      ...(traceHeader === undefined ? {} : { traceHeader }),
    };
    queue.push(message);
    return message;
  }

  // An EventBridge rule with an SQS target sends the whole event, not just its Detail.
  // AWS copies the entry's TraceHeader to the message's AWSTraceHeader attribute (ADR-0027).
  function ruleTarget(entry: Record<string, string>, account: string, region: string, replayName?: string): void {
    if (entry['Source'] !== 'core-api') return;
    enqueue(
      JSON.stringify({
        ...(replayName === undefined ? {} : { 'replay-name': replayName }),
        version: '0',
        id: randomUUID(),
        'detail-type': entry['DetailType'],
        source: entry['Source'],
        account,
        time: new Date().toISOString(),
        region,
        resources: [],
        detail: JSON.parse(entry['Detail'] ?? 'null') as unknown,
      }),
      entry['TraceHeader'],
    );
  }

  function putEvents(body: unknown, response: ServerResponse): void {
    const entries = (body as { Entries?: unknown } | null)?.Entries;
    if (!Array.isArray(entries) || entries.length < 1 || entries.length > MAX_ITEMS) {
      awsError(response, JSON_1_1, 400, 'ValidationException', `Entries must hold 1 to ${MAX_ITEMS} items.`);
      return;
    }
    for (const entry of entries as Record<string, string>[]) {
      for (const field of ['Source', 'DetailType', 'Detail', 'EventBusName']) {
        if (typeof entry[field] !== 'string' || entry[field] === '') {
          awsError(response, JSON_1_1, 400, 'ValidationException', `Entries.${field} must be a non-empty string.`);
          return;
        }
      }
      if (entry['TraceHeader'] !== undefined && typeof entry['TraceHeader'] !== 'string') {
        awsError(response, JSON_1_1, 400, 'ValidationException', 'Entries.TraceHeader must be a string.');
        return;
      }
    }
    for (const entry of entries as Record<string, string>[]) {
      ruleTarget(entry, '000000000000', 'eu-west-2');
      if (archive !== undefined) archived.push({ at: Date.now(), entry });
    }
    send(response, 200, { FailedEntryCount: 0, Entries: entries.map(() => ({ EventId: randomUUID() })) }, JSON_1_1);
  }

  /** Sends the events of a period to the rule again. AWS adds the name of the replay to each one. */
  function startReplay(body: Record<string, unknown>, response: ServerResponse): void {
    const { Arn, FilterArns } = (body['Destination'] ?? {}) as { Arn?: string; FilterArns?: string[] };
    if (archive === undefined || body['EventSourceArn'] !== archive.archiveArn || Arn !== archive.busArn || FilterArns?.join() !== archive.ruleArn) {
      awsError(response, JSON_1_1, 400, 'ResourceNotFoundException', 'The archive, the bus, and the rule do not match.');
      return;
    }
    const [from, to] = [Date.parse(String(body['EventStartTime'])), Date.parse(String(body['EventEndTime']))];
    if (!(from < to)) {
      awsError(response, JSON_1_1, 400, 'ValidationException', 'The start must come before the end.');
      return;
    }
    const ReplayName = String(body['ReplayName']);
    for (const { at, entry } of archived) if (at >= from && at < to) ruleTarget(entry, '000000000000', 'eu-west-2', ReplayName);
    replays.push({ ReplayName, State: 'COMPLETED' });
    send(response, 200, { State: 'STARTING' }, JSON_1_1);
  }

  /** Moves each message that used up its receives, as SQS does when it would return the message again. */
  function moveSpent(now: number): void {
    for (const message of queue.filter((one) => one.visibleAt <= now && one.receiveCount >= deadLetters.maxReceiveCount)) {
      queue.splice(queue.indexOf(message), 1);
      dead.push({ ...message, receiveCount: 0 });
    }
  }

  function takeVisible(from: QueuedMessage[], max: number, visibilityMs: number): QueuedMessage[] {
    const now = Date.now();
    moveSpent(now);
    const taken = from.filter((message) => message.visibleAt <= now).slice(0, max);
    for (const message of taken) {
      message.visibleAt = now + visibilityMs;
      message.receiptHandle = randomUUID();
      message.receiveCount += 1;
    }
    return taken;
  }

  async function receiveMessage(body: Record<string, unknown>, response: ServerResponse): Promise<void> {
    const max = Number(body['MaxNumberOfMessages'] ?? 1);
    const waitSeconds = Number(body['WaitTimeSeconds'] ?? 0);
    if (!Number.isInteger(max) || max < 1 || max > MAX_ITEMS) {
      awsError(response, JSON_1_0, 400, 'InvalidParameterValue', `MaxNumberOfMessages must be 1 to ${MAX_ITEMS}.`);
      return;
    }
    const from = body['QueueUrl'] === deadLetters.queueUrl ? dead : queue;
    const visibilityMs = body['VisibilityTimeout'] === undefined ? (deadLetters.visibilityMs ?? VISIBILITY_MS) : Number(body['VisibilityTimeout']) * 1000;
    const deadline = Date.now() + waitSeconds * 1000;
    let taken = takeVisible(from, max, visibilityMs);
    while (taken.length === 0 && Date.now() < deadline) {
      await sleep(POLL_STEP_MS);
      taken = takeVisible(from, max, visibilityMs);
    }
    const withTraceHeader = asksForTraceHeader(body['MessageSystemAttributeNames']);
    const Messages = taken.map((message) => ({
      MessageId: message.MessageId,
      ReceiptHandle: message.receiptHandle,
      MD5OfBody: md5(message.Body),
      Body: message.Body,
      ...(withTraceHeader && message.traceHeader !== undefined
        ? { Attributes: { AWSTraceHeader: message.traceHeader } }
        : {}),
    }));
    send(response, 200, Messages.length > 0 ? { Messages } : {}, JSON_1_0);
  }

  function deleteMessage(body: Record<string, unknown>, response: ServerResponse): void {
    const from = body['QueueUrl'] === deadLetters.queueUrl ? dead : queue;
    const index = from.findIndex((message) => message.receiptHandle === body['ReceiptHandle']);
    if (index === -1) {
      awsError(response, JSON_1_0, 400, 'ReceiptHandleIsInvalid', 'The receipt handle is not valid.');
      return;
    }
    from.splice(index, 1);
    send(response, 200, {}, JSON_1_0);
  }

  async function awsCall(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const target = String(request.headers['x-amz-target'] ?? '');
    const contentType = target.startsWith('AWSEvents.') ? JSON_1_1 : JSON_1_0;
    if (!request.headers['content-type']?.startsWith(contentType)) {
      awsError(response, contentType, 400, 'SerializationException', `The content type must be ${contentType}.`);
      return;
    }
    // The fake does not check the SigV4 signature. The tests pass dummy keys, and the SDK owns signing.
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(await readBody(request)) as Record<string, unknown>;
    } catch {
      awsError(response, contentType, 400, 'SerializationException', 'The body is not valid JSON.');
      return;
    }
    switch (target) {
      case PUT_EVENTS:
        putEvents(body, response);
        return;
      case 'AWSEvents.StartReplay':
        startReplay(body, response);
        return;
      case 'AWSEvents.ListReplays':
        send(response, 200, { Replays: body['EventSourceArn'] === archive?.archiveArn ? replays : [] }, JSON_1_1);
        return;
      case `${SQS_PREFIX}ReceiveMessage`:
        await receiveMessage(body, response);
        return;
      case `${SQS_PREFIX}DeleteMessage`:
        deleteMessage(body, response);
        return;
      case `${SQS_PREFIX}SendMessage`: {
        const message = enqueue(String(body['MessageBody'] ?? ''));
        send(response, 200, { MessageId: message.MessageId, MD5OfMessageBody: md5(message.Body) }, JSON_1_0);
        return;
      }
      case `${SQS_PREFIX}StartMessageMoveTask`: {
        if (body['SourceArn'] !== deadLetters.arns[0] || body['DestinationArn'] !== deadLetters.arns[1]) {
          awsError(response, contentType, 400, 'ResourceNotFoundException', 'The two queues do not match.');
          return;
        }
        const moved = dead.splice(0).map(({ Body, traceHeader }) => enqueue(Body, traceHeader));
        moves.push({ Status: 'COMPLETED', ApproximateNumberOfMessagesMoved: moved.length });
        send(response, 200, { TaskHandle: `task-of-${moved.length}` }, JSON_1_0);
        return;
      }
      case `${SQS_PREFIX}ListMessageMoveTasks`:
        send(response, 200, { Results: body['SourceArn'] === deadLetters.arns[0] ? moves : [] }, JSON_1_0);
        return;
      default:
        awsError(response, contentType, 400, 'UnknownOperationException', `The fake does not support ${target}.`);
    }
  }

  async function route(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const url = new URL(request.url ?? '/', 'http://fake');
    if (request.method === 'POST' && request.headers['x-amz-target'] !== undefined) {
      await awsCall(request, response);
      return;
    }
    // The routes below start with `_` and exist only for the tests. AWS has no such routes.
    const key = `${request.method} ${url.pathname}`;
    switch (key) {
      case 'GET /_health':
        send(response, 200, { status: 'ok' });
        return;
      case 'POST /_enqueue': {
        const message = enqueue(await readBody(request));
        send(response, 200, { messageId: message.MessageId, enqueuedAt: message.enqueuedAt });
        return;
      }
      case 'GET /_dead':
        send(response, 200, { body: dead[0]?.Body });
        return;
      case 'GET /_queue':
        send(response, 200, {
          depth: queue.length,
          dead: dead.length,
          messages: queue.map(({ MessageId, enqueuedAt, receiveCount }) => ({ MessageId, enqueuedAt, receiveCount })),
        });
        return;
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
  const port = Number(process.env['FAKE_AWS_PORT'] ?? 4020);
  const server = createFakeAws();
  server.listen(port, '127.0.0.1', () => {
    console.log(`fake AWS listening on http://127.0.0.1:${port}`);
  });
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => server.close(() => process.exit(0)));
  }
}
