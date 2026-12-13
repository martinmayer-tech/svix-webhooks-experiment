import { readFileSync } from 'node:fs';
import { EVENT_TYPES } from '@svix-webhooks-experiment/api-events';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import type { BffSettings } from './settings.js';

/** A fetch-compatible call. Every receiver call goes through it, and it honours init.signal. */
export type FetchLike = (
  input: string | URL | Request,
  init?: { headers?: Record<string, string>; signal?: AbortSignal },
) => Promise<Response>;

export interface AppOptions {
  settings: BffSettings;
  fetch?: FetchLike;
  /** A Fastify logger option. Tests pass one to inspect what is logged. */
  logger?: false | { level: string; stream: NodeJS.WritableStream };
}

type EventTypeName = (typeof EVENT_TYPES)[number];
type Resource = 'product' | 'category' | 'customer' | 'order';

interface FieldError {
  field: string;
  message: string;
}

interface StoredEvent {
  id: string;
  eventId: string;
  eventType: EventTypeName;
  occurredAt: string;
  receivedAt: string;
  data: Record<string, unknown>;
}

interface WebhookView extends StoredEvent {
  resource: Resource;
  action: string;
  subjectId: string;
}

interface Stats {
  total: number;
  byEventType: Record<string, number>;
}

interface EventList {
  data: StoredEvent[];
  nextCursor: string | null;
  stats: Stats;
}

const RECEIVER_TIMEOUT_MS = 2000;
const EVENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const LIMIT_MIN = 1;
const LIMIT_MAX = 100;
const CURSOR_MAX_LENGTH = 200;
const REDACTED_PATHS = ['req.headers.authorization'];
const OPENAPI_YAML = readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8');

/** A failure with a fixed code and status. Its message is safe to send. */
class BffError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details: FieldError[] | undefined;

  constructor(statusCode: number, code: string, message: string, details?: FieldError[]) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/** A receiver fault. The reason is a fixed phrase, never receiver text or a URL. */
class UpstreamError extends BffError {
  readonly operation: string;
  readonly reason: string;

  constructor(operation: string, reason: string) {
    super(502, 'UPSTREAM_ERROR', 'The receiver failed or did not reply in time.');
    this.operation = operation;
    this.reason = reason;
  }
}

const notFound = (): BffError => new BffError(404, 'NOT_FOUND', 'No stored event has this id.');
const invalid = (details: FieldError[]): BffError =>
  new BffError(400, 'VALIDATION_ERROR', 'The request breaks the contract.', details);

function errorBody(code: string, message: string, details?: FieldError[]) {
  return {
    error: { code, message, ...(details === undefined ? {} : { details }) },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function statusOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('statusCode' in error)) return undefined;
  return typeof error.statusCode === 'number' ? error.statusCode : undefined;
}

function isEventType(value: unknown): value is EventTypeName {
  return typeof value === 'string' && (EVENT_TYPES as readonly string[]).includes(value);
}

function isStoredEvent(value: unknown): value is StoredEvent {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['eventId'] === 'string' &&
    isEventType(value['eventType']) &&
    typeof value['occurredAt'] === 'string' &&
    typeof value['receivedAt'] === 'string' &&
    isRecord(value['data'])
  );
}

function isStats(value: unknown): value is Stats {
  return (
    isRecord(value) &&
    typeof value['total'] === 'number' &&
    isRecord(value['byEventType']) &&
    Object.values(value['byEventType']).every((count) => typeof count === 'number')
  );
}

/** Checks the receiver list reply. Anything else is a fault. */
function asEventList(operation: string, body: unknown): EventList {
  if (
    !isRecord(body) ||
    !Array.isArray(body['data']) ||
    !body['data'].every(isStoredEvent) ||
    !(body['nextCursor'] === null || typeof body['nextCursor'] === 'string') ||
    !isStats(body['stats'])
  ) {
    throw new UpstreamError(operation, 'unexpected list reply');
  }
  return { data: body['data'], nextCursor: body['nextCursor'], stats: body['stats'] };
}

/** Builds the view: the stored event plus resource, action, and subjectId. */
function toView(operation: string, event: StoredEvent): WebhookView {
  const dot = event.eventType.indexOf('.');
  const resource = event.eventType.slice(0, dot) as Resource;
  const action = event.eventType.slice(dot + 1);
  const subjectId = subjectIdOf(event);
  if (subjectId === undefined) {
    throw new UpstreamError(operation, 'event has no subject id');
  }
  return {
    id: event.id,
    eventId: event.eventId,
    eventType: event.eventType,
    occurredAt: event.occurredAt,
    receivedAt: event.receivedAt,
    data: event.data,
    resource,
    action,
    subjectId,
  };
}

function subjectIdOf(event: StoredEvent): string | undefined {
  if (event.eventType === 'order.status-changed') {
    const order = event.data['order'];
    return isRecord(order) && typeof order['id'] === 'string' ? order['id'] : undefined;
  }
  const id = event.data['id'];
  return typeof id === 'string' ? id : undefined;
}

/** Reads one query value. A repeated name is a contract break. */
function queryValue(query: Record<string, unknown>, name: string, issues: FieldError[]): string | undefined {
  const value = query[name];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    issues.push({ field: name, message: 'must appear once' });
    return undefined;
  }
  return value;
}

/** Checks the list query before the receiver call, then forwards it. */
function listParams(raw: unknown): URLSearchParams {
  const query = isRecord(raw) ? raw : {};
  const issues: FieldError[] = [];
  const forwarded = new URLSearchParams();

  const limit = queryValue(query, 'limit', issues);
  if (limit !== undefined) {
    const value = Number(limit);
    if (!/^\d+$/.test(limit) || value < LIMIT_MIN || value > LIMIT_MAX) {
      issues.push({ field: 'limit', message: `must be a whole number from ${LIMIT_MIN} to ${LIMIT_MAX}` });
    } else {
      forwarded.set('limit', String(value));
    }
  }

  const cursor = queryValue(query, 'cursor', issues);
  if (cursor !== undefined) {
    if (cursor.length < 1 || cursor.length > CURSOR_MAX_LENGTH) {
      issues.push({ field: 'cursor', message: `must be 1 to ${CURSOR_MAX_LENGTH} characters` });
    } else {
      forwarded.set('cursor', cursor);
    }
  }

  const eventType = queryValue(query, 'eventType', issues);
  if (eventType !== undefined) {
    if (!isEventType(eventType)) {
      issues.push({ field: 'eventType', message: 'must be one of the 11 event types' });
    } else {
      forwarded.set('eventType', eventType);
    }
  }

  if (issues.length > 0) throw invalid(issues);
  return forwarded;
}

/** Builds the BFF HTTP server. Every route is a GET and makes at most one receiver call. */
export function buildApp(options: AppOptions): FastifyInstance {
  const { settings } = options;
  const fetchImpl: FetchLike = options.fetch ?? ((input, init) => fetch(input, init));

  const app = Fastify({
    logger:
      options.logger === undefined
        ? { level: 'info', redact: REDACTED_PATHS }
        : options.logger === false
          ? false
          : { level: options.logger.level, stream: options.logger.stream, redact: REDACTED_PATHS },
  });

  /** One GET to the receiver with the read token. A network fault, a timeout, or a bad reply throws. */
  async function receiverGet(
    operation: string,
    path: string,
    params?: URLSearchParams,
  ): Promise<{ found: false } | { found: true; body: unknown }> {
    const url = new URL(settings.receiverUrl);
    url.pathname = `${url.pathname.replace(/\/$/, '')}${path}`;
    url.search = params?.toString() ?? '';

    let response: Response;
    try {
      response = await fetchImpl(url.href, {
        headers: { authorization: `Bearer ${settings.receiverReadToken}` },
        signal: AbortSignal.timeout(RECEIVER_TIMEOUT_MS),
      });
    } catch {
      throw new UpstreamError(operation, 'no reply in time');
    }

    if (response.status === 404) {
      await response.body?.cancel().catch(() => undefined);
      return { found: false };
    }
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => undefined);
      throw new UpstreamError(operation, `status ${response.status}`);
    }
    try {
      return { found: true, body: await response.json() };
    } catch {
      throw new UpstreamError(operation, 'unreadable reply');
    }
  }

  async function listFromReceiver(operation: string, params: URLSearchParams): Promise<EventList> {
    const reply = await receiverGet(operation, '/v1/events', params);
    if (!reply.found) throw new UpstreamError(operation, 'status 404');
    return asEventList(operation, reply.body);
  }

  app.setErrorHandler((error: unknown, request, reply) => {
    if (error instanceof UpstreamError) {
      request.log.error({ operation: error.operation, reason: error.reason }, 'receiver call failed');
      return reply.code(502).send(errorBody(error.code, error.message));
    }
    if (error instanceof BffError) {
      return reply.code(error.statusCode).send(errorBody(error.code, error.message, error.details));
    }
    const status = statusOf(error);
    if (status !== undefined && status >= 400 && status < 500) {
      return reply.code(400).send(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
    }
    request.log.error({ errorName: error instanceof Error ? error.name : 'unknown' }, 'request failed');
    return reply.code(500).send(errorBody('INTERNAL_ERROR', 'An internal error occurred.'));
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send(errorBody('NOT_FOUND', 'The route does not exist.')),
  );

  // CORS is one named origin, set by hand. Unset, no reply carries the header.
  if (settings.allowedOrigin !== undefined) {
    const allowedOrigin = settings.allowedOrigin;
    app.addHook('onSend', async (request: FastifyRequest, reply, payload) => {
      reply.header('vary', 'Origin');
      if (request.headers.origin === allowedOrigin) {
        reply.header('access-control-allow-origin', allowedOrigin);
      }
      return payload;
    });
  }

  app.get('/health', async () => ({ status: 'ok' }));

  app.get('/openapi.yaml', async (_request, reply) => reply.type('application/yaml; charset=utf-8').send(OPENAPI_YAML));

  app.get('/v1/webhooks', async (request) => {
    const params = listParams(request.query);
    const list = await listFromReceiver('listWebhooks', params);
    return {
      data: list.data.map((event) => toView('listWebhooks', event)),
      nextCursor: list.nextCursor,
    };
  });

  app.get<{ Params: { id: string } }>('/v1/webhooks/:id', async (request) => {
    const { id } = request.params;
    // An id outside the pattern cannot be stored, so the receiver is not asked.
    if (!EVENT_ID_PATTERN.test(id)) throw notFound();
    const reply = await receiverGet('getWebhook', `/v1/events/${id}`);
    if (!reply.found) throw notFound();
    if (!isStoredEvent(reply.body)) throw new UpstreamError('getWebhook', 'unexpected read reply');
    return toView('getWebhook', reply.body);
  });

  app.get('/v1/summary', async () => {
    const list = await listFromReceiver('getSummary', new URLSearchParams({ limit: '1' }));
    return {
      total: list.stats.total,
      byEventType: list.stats.byEventType,
      lastReceivedAt: list.data[0]?.receivedAt ?? null,
    };
  });

  return app;
}
