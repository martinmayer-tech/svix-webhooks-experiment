import { readFileSync } from 'node:fs';
import type { Writable } from 'node:stream';
import { EVENT_TYPES, validateEvent } from '@svix-webhooks-experiment/api-events';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import { Webhook } from 'svix';
import { deliveryAuthOk, readTokenOk, singleHeader } from './auth.js';
import type { ReceiverSettings } from './settings.js';
import { decodeCursor, encodeCursor, EventStore, type StoredEvent } from './store.js';

export interface AppOptions {
  settings: ReceiverSettings;
  /** Log lines go here as JSON. Absent means no log output. */
  logger?: Writable;
  /** The receiver clock for receivedAt. */
  now?: () => Date;
}

interface FieldError {
  field: string;
  message: string;
}

interface EventParams {
  id: string;
}

const BODY_LIMIT_BYTES = 256 * 1024;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const CURSOR_MAX_LENGTH = 200;
const REFUSED_MESSAGE = 'The request was refused.';
const OPENAPI_YAML = readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8');

/** A failure with a fixed code and status. Its message is safe to send. */
class ReceiverError extends Error {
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

// One fixed 401 for every auth or signature failure, so a reply never says which check failed.
const refused = (): ReceiverError => new ReceiverError(401, 'UNAUTHORIZED', REFUSED_MESSAGE);
const notFound = (): ReceiverError => new ReceiverError(404, 'NOT_FOUND', 'The event was not found.');
const invalid = (details: FieldError[]): ReceiverError =>
  new ReceiverError(400, 'VALIDATION_ERROR', 'The request breaks the contract.', details);

function errorBody(code: string, message: string, details?: FieldError[]) {
  return { error: { code, message, ...(details === undefined ? {} : { details }) } };
}

function statusOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('statusCode' in error)) return undefined;
  return typeof error.statusCode === 'number' ? error.statusCode : undefined;
}

/** Splits an api-events message such as "/data must have required property 'name'" into a path and a text. */
function toFieldError(message: string): FieldError {
  const match = /^(\S*) (.*)$/s.exec(message);
  return match ? { field: match[1] ?? '/', message: match[2] ?? '' } : { field: '/', message };
}

/** Reads the list query. Every bad parameter is reported with its name. */
function listQuery(input: FastifyRequest['query']): { limit: number; eventType?: string; before?: number } {
  const query = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const issues: FieldError[] = [];

  let limit = DEFAULT_LIMIT;
  if (query['limit'] !== undefined) {
    const rawLimit = query['limit'];
    const value = typeof rawLimit === 'string' && /^\d+$/.test(rawLimit) ? Number(rawLimit) : Number.NaN;
    if (value >= 1 && value <= MAX_LIMIT) {
      limit = value;
    } else {
      issues.push({ field: 'limit', message: `must be a whole number from 1 to ${MAX_LIMIT}` });
    }
  }

  let eventType: string | undefined;
  if (query['eventType'] !== undefined) {
    const rawType = query['eventType'];
    if (typeof rawType === 'string' && (EVENT_TYPES as readonly string[]).includes(rawType)) {
      eventType = rawType;
    } else {
      issues.push({ field: 'eventType', message: 'must be one of the api-events types' });
    }
  }

  let before: number | undefined;
  if (query['cursor'] !== undefined) {
    const rawCursor = query['cursor'];
    const seq =
      typeof rawCursor === 'string' && rawCursor.length <= CURSOR_MAX_LENGTH ? decodeCursor(rawCursor) : undefined;
    if (seq === undefined) {
      issues.push({ field: 'cursor', message: 'must be a cursor from a previous nextCursor' });
    } else {
      before = seq;
    }
  }

  if (issues.length > 0) throw invalid(issues);
  return { limit, eventType, before };
}

/**
 * Builds the receiver HTTP server. Each delivery runs its checks in this order:
 * body size, auth header, signature, repeat svix-id, schema. ADR-0022 records why.
 */
export function buildApp(options: AppOptions): FastifyInstance {
  const { settings } = options;
  const now = options.now ?? (() => new Date());
  const store = new EventStore(settings.maxEvents);
  const verifier = new Webhook(settings.signingSecret);

  // The signing secret, the auth values, and the signature headers never reach a log line.
  const redactedPaths = [
    'req.headers.authorization',
    `req.headers["${settings.apiKeyHeader.toLowerCase()}"]`,
    'req.headers["svix-signature"]',
    'req.headers["svix-timestamp"]',
  ];
  const logging =
    options.logger === undefined
      ? false
      : { level: 'info' as const, stream: options.logger, redact: redactedPaths };

  // The body is kept as raw text, so the signature covers the exact bytes Svix sent.
  // The size limit applies while the body is read, before any auth check runs.
  const app = Fastify({ logger: logging, bodyLimit: BODY_LIMIT_BYTES });

  // The built-in JSON parser would hand over a parsed object, so the defaults go first.
  app.removeAllContentTypeParsers();
  app.addContentTypeParser('*', { parseAs: 'string' }, (_request, body, done) => {
    done(null, body);
  });

  app.setErrorHandler((error: unknown, _request, reply) => {
    if (error instanceof ReceiverError) {
      return reply.code(error.statusCode).send(errorBody(error.code, error.message, error.details));
    }
    const status = statusOf(error);
    if (status === 413) {
      return reply.code(413).send(errorBody('PAYLOAD_TOO_LARGE', 'The body is over 256 KiB.'));
    }
    if (status !== undefined && status >= 400 && status < 500) {
      return reply.code(400).send(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
    }
    return reply.code(500).send(errorBody('INTERNAL_ERROR', 'An internal error occurred.'));
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send(errorBody('NOT_FOUND', 'The route does not exist.')),
  );

  const requireReadToken = async (request: FastifyRequest): Promise<void> => {
    if (!readTokenOk(settings.readToken, request.headers)) throw refused();
  };

  // Public routes.

  app.get('/health', async () => ({ status: 'ok' }));

  app.get('/openapi.yaml', async (_request, reply) => reply.type('application/yaml; charset=utf-8').send(OPENAPI_YAML));

  // Svix delivery route. No version prefix, because Svix calls the registered URL.

  app.post('/webhooks', async (request, reply) => {
    const raw = typeof request.body === 'string' ? request.body : '';
    const headers = request.headers;

    if (!deliveryAuthOk(settings, headers)) throw refused();

    const svixId = singleHeader(headers, 'svix-id');
    const timestamp = singleHeader(headers, 'svix-timestamp');
    const signature = singleHeader(headers, 'svix-signature');
    if (svixId === undefined || svixId === '' || timestamp === undefined || signature === undefined) {
      throw refused();
    }
    try {
      // The SDK refuses a timestamp more than 5 minutes off the SDK clock. Its own error is dropped.
      verifier.verify(raw, { 'svix-id': svixId, 'svix-timestamp': timestamp, 'svix-signature': signature });
    } catch {
      throw refused();
    }

    if (store.has(svixId)) return reply.code(204).send();

    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      throw invalid([{ field: '/', message: 'must be a JSON object' }]);
    }
    const checked = validateEvent(body);
    if (!checked.valid) throw invalid(checked.errors.map(toFieldError));

    const detail = body as { id: string; type: string; occurredAt: string; data: Record<string, unknown> };
    const event: StoredEvent = {
      id: svixId,
      eventId: detail.id,
      eventType: detail.type,
      occurredAt: detail.occurredAt,
      receivedAt: now().toISOString(),
      data: detail.data,
    };
    store.add(event);
    request.log.info({ svixId, eventType: detail.type }, 'delivery stored');
    return reply.code(204).send();
  });

  // Read routes. They need the read token, never a delivery auth value.

  app.get('/v1/events', { onRequest: requireReadToken }, async (request) => {
    const query = listQuery(request.query);
    const page = store.page({ limit: query.limit, eventType: query.eventType, before: query.before });
    return {
      data: page.events,
      nextCursor: page.nextSeq === undefined ? null : encodeCursor(page.nextSeq),
      stats: store.stats(),
    };
  });

  app.get<{ Params: EventParams }>('/v1/events/:id', { onRequest: requireReadToken }, async (request) => {
    const event = store.get(request.params.id);
    if (event === undefined) throw notFound();
    return event;
  });

  return app;
}
