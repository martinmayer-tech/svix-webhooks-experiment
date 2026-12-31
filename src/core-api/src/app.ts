import { readFileSync } from 'node:fs';
import type { Duplex } from 'node:stream';
import Fastify, { type FastifyError, type FastifyInstance, type FastifyReply, type FastifyRequest, type FastifyServerOptions } from 'fastify';
import { tracingPlugin } from '@svix-webhooks-experiment/tracing';
import { createAuthHook, refuseCatalogueWrite, sendRateLimited } from './auth.js';
import { createInMemoryCategoryStore, type CategoryStore } from './categories.js';
import { CONTRACT_PATH, loadContract, routeSchema, type Operation } from './contract.js';
import { createInMemoryCustomerStore, type CustomerStore } from './customers.js';
import { errorEnvelope, toErrorResponse } from './errors.js';
import { lowercaseIds } from './ids.js';
import { createKeyTable, type PartnerKey } from './keys.js';
import { createEventSink, type PublisherSettings } from './events/settings.js';
import { createNoopSink, type EventSink } from './events/sink.js';
import { createInMemoryOrderStore, type OrderStore } from './orders.js';
import { LIST_ROUTES, pageNumberError, pageNumberIssue } from './page-numbers.js';
import { callerAddress, createLimiter, DEFAULT_FAILURE_LIMIT, DEFAULT_REQUEST_LIMIT } from './rate-limit.js';
import { addStopRule } from './stop-rule.js';
import { serverOptions, type TlsSettings } from './tls.js';
import { createInMemoryStore, type ProductStore } from './store.js';
import { DEFAULT_PARTNER_RECORD_LIMIT, type SchemaFor } from './routes/common.js';
import { registerCategoryRoutes } from './routes/categories.js';
import { registerCustomerRoutes } from './routes/customers.js';
import { registerOrderRoutes } from './routes/orders.js';
import { registerProductRoutes } from './routes/products.js';
import { contractValidator } from './validator.js';

export interface AppOptions {
  /** The operator keys. Each one reaches every record. */
  apiKeys: readonly string[];
  /** The partner keys. Each one reaches the records of its partner (ADR-0054). */
  partnerKeys?: readonly PartnerKey[];
  /** `true` logs to stdout. A `stream` sends the log lines there, as tests do. */
  logger?: boolean | { stream: NodeJS.WritableStream };
  store?: ProductStore;
  categories?: CategoryStore;
  customers?: CustomerStore;
  orders?: OrderStore;
  /** The event sink the write routes enqueue to. It wins over `publisher`. */
  events?: EventSink;
  /** Builds the event sink with Fastify's logger when `events` is absent. Default: the no-op sink. */
  publisher?: PublisherSettings;
  /** The rate limits (ADR-0045). Each default applies when absent. A trusted proxy names the caller (ADR-0060). Tests set the clock. */
  limits?: { requests?: number; failures?: number; trustedProxies?: string[] | undefined; now?: () => number };
  /** The most customers, and the most orders, that one partner can hold. The default is 10,000. */
  partnerRecordLimit?: number;
  /** The certificate pair (ADR-0047). Absent, the app serves HTTP. */
  tls?: TlsSettings | undefined;
}

/** Fastify's own entry, but with the `Host` that arrived. Fastify logs the one that a proxy header names (ADR-0060). */
function requestLogEntry(request: FastifyRequest): Record<string, unknown> {
  return {
    method: request.method,
    url: request.url,
    version: request.headers['accept-version'],
    host: request.headers.host,
    remoteAddress: request.ip,
    remotePort: request.socket?.remotePort,
  };
}

function loggerOption(logger: AppOptions['logger']): FastifyServerOptions['logger'] {
  if (logger === undefined || logger === false) return false;
  return { ...(logger === true ? {} : logger), serializers: { req: requestLogEntry } };
}

const routesByApp = new WeakMap<FastifyInstance, Operation[]>();

/** The registered routes in OpenAPI path form, without the HEAD routes Fastify adds. */
export function routeList(app: FastifyInstance): Operation[] {
  return routesByApp.get(app) ?? [];
}

/**
 * Answers a router error in the error envelope. Fastify sends a broken percent code, an over-long
 * path part, and an async constraint fault to `frameworkErrors`, not to the error handler.
 */
function sendRouterError(error: FastifyError, request: FastifyRequest, reply: FastifyReply): void {
  const { statusCode, body } = toErrorResponse(error);
  if (statusCode === 500) {
    request.log.error(error);
  }
  void reply.code(statusCode).send(body);
}

const unreadableRequestBody = () => errorEnvelope('VALIDATION_ERROR', 'The request cannot be read.');

const CLIENT_ERROR_BODY = JSON.stringify(unreadableRequestBody());
/** One fixed raw reply for every client error. It holds no part of the request. */
const CLIENT_ERROR_REPLY = [
  'HTTP/1.1 400 Bad Request',
  'Content-Type: application/json; charset=utf-8',
  `Content-Length: ${Buffer.byteLength(CLIENT_ERROR_BODY)}`,
  'X-Content-Type-Options: nosniff',
  'Connection: close',
  '',
  CLIENT_ERROR_BODY,
].join('\r\n');

/**
 * Answers malformed raw HTTP that Node refuses before Fastify routes it: a bad request line,
 * a bad header byte, an oversized header, a bad chunk. Every code gets the same 400, and 431
 * becomes 400 too (ADR-0039, ADR-0043). A reset or unwritable socket gets no reply. The handler never
 * logs the raw bytes and never throws.
 */
export function answerClientError(error: Error & { code?: string }, socket: Duplex): void {
  try {
    if (error.code !== 'ECONNRESET' && socket.writable && !socket.destroyed) socket.write(CLIENT_ERROR_REPLY);
  } catch {
    // A socket that fails the write is destroyed below.
  }
  try {
    socket.destroy();
  } catch {
    // A socket that cannot be destroyed is already gone.
  }
}

/**
 * Node answers an HTTP/1.1 request with no Host on its own, with an empty 400 body. `core-api`
 * turns that check off and makes it here, so the reply uses the error envelope (ADR-0043).
 */
function missingHost(request: FastifyRequest): boolean {
  const { httpVersionMajor, httpVersionMinor } = request.raw;
  const needsHost = httpVersionMajor > 1 || (httpVersionMajor === 1 && httpVersionMinor >= 1);
  return needsHost && request.headers.host === undefined;
}

const notFoundBody = () => errorEnvelope('NOT_FOUND', 'No such route.');

/** JSON travels as UTF-8 (RFC 8259). A missing charset, `utf-8`, or `utf8` in any case passes. */
function isUtf8Charset(contentType: string | undefined): boolean {
  const parameters = (contentType ?? '').split(';').slice(1);
  for (const parameter of parameters) {
    const [name, ...rest] = parameter.split('=');
    if (name?.trim().toLowerCase() !== 'charset') continue;
    const value = rest.join('=').trim().replace(/^"(.*)"$/, '$1').toLowerCase();
    if (value !== 'utf-8' && value !== 'utf8') return false;
  }
  return true;
}

/** Decodes strict UTF-8. A bad byte run gives undefined rather than U+FFFD. */
function decodeUtf8(body: Buffer): string | undefined {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(body);
  } catch {
    return undefined;
  }
}

/** A 400 the error handler maps to VALIDATION_ERROR, as an unreadable request (ADR-0030). */
function unreadableBody(): Error {
  return Object.assign(new Error('The request body is not UTF-8 text.'), { statusCode: 400 });
}

export async function buildApp(options: AppOptions): Promise<FastifyInstance> {
  const apiKeys = options.apiKeys.filter((key) => key !== '');
  if (apiKeys.length === 0) {
    throw new Error('No API key is configured. Set CORE_API_KEYS to one or more keys.');
  }
  const findCaller = createKeyTable(apiKeys, options.partnerKeys ?? []);
  const products = options.store ?? createInMemoryStore();
  const categories = options.categories ?? createInMemoryCategoryStore();
  const customers = options.customers ?? createInMemoryCustomerStore();
  const orders = options.orders ?? createInMemoryOrderStore();
  const partnerRecordLimit = options.partnerRecordLimit ?? DEFAULT_PARTNER_RECORD_LIMIT;
  const contract = loadContract();
  const schemaFor: SchemaFor = (method, path) => routeSchema(contract, method, path);

  const app = Fastify({
    logger: loggerOption(options.logger),
    frameworkErrors: sendRouterError,
    clientErrorHandler: answerClientError,
    ...serverOptions(options.tls),
    trustProxy: options.limits?.trustedProxies ?? false,
    return503OnClosing: false,
  });
  addStopRule(app);
  // The plugin loads before any hook or route, so every request line carries the trace ids (REQ-804).
  await app.register(tracingPlugin);
  app.setValidatorCompiler(contractValidator);
  const events =
    options.events ?? (options.publisher ? await createEventSink(options.publisher, app.log) : createNoopSink());
  app.addHook('onClose', async () => {
    await events.close();
  });

  const routes: Operation[] = [];
  routesByApp.set(app, routes);
  app.addHook('onRoute', (route) => {
    const methods = Array.isArray(route.method) ? route.method : [route.method];
    for (const method of methods.filter((m) => m !== 'HEAD')) {
      routes.push({ method, path: route.url.replace(/:(\w+)/g, '{$1}') });
    }
  });

  // The Host check runs before the key check. No core-api hook sets nosniff, so it sets that itself.
  app.addHook('onRequest', async (request, reply) => {
    if (missingHost(request)) {
      await reply
        .code(400)
        .headers({ connection: 'close', 'x-content-type-options': 'nosniff' })
        .send(unreadableRequestBody());
    }
  });
  const { requests = DEFAULT_REQUEST_LIMIT, failures = DEFAULT_FAILURE_LIMIT, now } = options.limits ?? {};
  const requestsByAddress = createLimiter(requests, now);
  // The address limit comes before the key check. /health skips it, so a health check never fails under load.
  app.addHook('onRequest', async (request, reply) => {
    if (request.routeOptions.url === '/health') return;
    const wait = requestsByAddress.take(callerAddress(request.ip));
    if (wait > 0) {
      await sendRateLimited(reply, wait);
    }
  });
  app.addHook(
    'onRequest',
    createAuthHook(findCaller, { failures: createLimiter(failures, now), requests: createLimiter(requests, now) }),
  );
  // A request that matches no route gets 404 here, after the key check and before the body parser,
  // so its body never decides the reply (ADR-0040).
  app.addHook('onRequest', async (request, reply) => {
    if (request.is404) {
      await reply.code(404).send(notFoundBody());
    }
  });
  app.addHook('onRequest', refuseCatalogueWrite);
  // preValidation runs before Ajv coerces the query, so it sees the raw page number text (REQ-1201).
  // Fastify adds a HEAD route for each GET route, and HEAD builds the same list, so both are checked.
  app.addHook('preValidation', async (request) => {
    if ((request.method !== 'GET' && request.method !== 'HEAD') || !LIST_ROUTES.has(request.routeOptions.url ?? '')) {
      return;
    }
    const issue = pageNumberIssue(request.query);
    if (issue) {
      throw pageNumberError(issue);
    }
  });
  // preHandler runs after the schema check, so an id that breaks `format: uuid` still gets 400.
  app.addHook('preHandler', async (request) => {
    lowercaseIds(request);
  });

  // An empty JSON body reads as no body, so a bodyless DELETE with a JSON content type succeeds.
  // A route with a required body still fails its schema check with 400 VALIDATION_ERROR.
  // The body is read as bytes and decoded as strict UTF-8, so no foreign letter turns into U+FFFD
  // in a stored record (ADR-0040).
  const parseJson = app.getDefaultJsonParser('error', 'error');
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (request, body, done) => {
    const text = isUtf8Charset(request.headers['content-type']) ? decodeUtf8(body as Buffer) : undefined;
    if (text === undefined) {
      done(unreadableBody(), undefined);
      return;
    }
    if (text === '') {
      done(null, undefined);
      return;
    }
    parseJson(request, text, done);
  });
  app.setErrorHandler((error, request, reply) => {
    const { statusCode, body } = toErrorResponse(error);
    if (statusCode === 500) {
      request.log.error(error);
    }
    return reply.code(statusCode).send(body);
  });
  app.setNotFoundHandler((_request, reply) => reply.code(404).send(notFoundBody()));

  app.get('/health', () => ({ status: 'ok' }));

  const contractText = readFileSync(CONTRACT_PATH, 'utf8');
  app.get('/openapi.yaml', (_request, reply) => reply.type('application/yaml').send(contractText));

  registerProductRoutes(app, { products, categories, events, schemaFor });
  registerCategoryRoutes(app, { categories, products, events, schemaFor });
  registerCustomerRoutes(app, { customers, orders, events, partnerRecordLimit, schemaFor });
  registerOrderRoutes(app, { orders, customers, products, events, partnerRecordLimit, schemaFor });

  await app.ready();
  return app;
}
