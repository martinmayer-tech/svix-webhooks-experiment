import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Socket } from 'node:net';
import { EVENT_TYPES } from '@svix-webhooks-experiment/api-events';
import { tracingPlugin } from '@svix-webhooks-experiment/tracing';
import Fastify, {
  type FastifyBaseLogger,
  type FastifyError,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
} from 'fastify';
import {
  authHeaders,
  authMetadata,
  authView,
  brokenTextIssue,
  checkAuth,
  checkEndpointChange,
  checkEndpointInput,
  lacksAuthHeader,
  type AuthOut,
  type Checked,
  type EndpointChange,
  type EndpointInput,
  type FieldError,
} from './auth-options.js';
import {
  checkAttemptQuery,
  checkMessageId,
  checkReplay,
  checkTestEvent,
  createGate,
  readAttempts,
  receiverWorks,
  SINCE_ISSUE,
} from './deliveries.js';
import { buildPartnerKit } from './developers.js';
import { createKeyedLock, type KeyedLock } from './endpoint-lock.js';
import { createHostResolver, isPublicHost, type ResolveHost } from './host-lookup.js';
import {
  callerAddress,
  createLimiter,
  DEFAULT_FAILURE_LIMIT,
  DEFAULT_REQUEST_LIMIT,
  RATE_LIMITED,
} from './rate-limit.js';
import { addStopRule } from './stop-rule.js';
import { serverOptions, type TlsSettings } from './tls.js';
import type { EndpointRecord, PartnerApp, PortalSvix } from './svix-port.js';
import { isTokenOf, issuePartnerToken, parsePartnerToken, tokensMatch, withStagedHash } from './tokens.js';
import { createUndoRunner, DEFAULT_UNDO_WAITS_MS, undoQuietly, type CreateTarget, type UndoRunner } from './undo.js';

export interface AppOptions {
  svix: PortalSvix;
  operatorToken: string;
  allowHttp: boolean;
  /** Opens private endpoint hosts and skips the DNS check (ADR-0050). Off when absent. */
  allowPrivateHosts?: boolean;
  /** Finds the addresses of an endpoint host. It asks DNS when absent. */
  resolveHost?: ResolveHost;
  /** Log lines go here instead of stdout. Tests use it to inspect what is logged. */
  logStream?: NodeJS.WritableStream;
  /** When each try to undo a lost create runs, in ms after the failure. A timeout skips the first. */
  undoWaitsMs?: readonly number[];
  /** The rate limits (ADR-0045). Each default applies when absent. A trusted proxy names the caller (ADR-0060). Tests set the clock. */
  limits?: { requests?: number; failures?: number; trustedProxies?: string[] | undefined; now?: () => number };
  /** The certificate pair (ADR-0047). Absent, the app serves HTTP. */
  tls?: TlsSettings | undefined;
}

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by the partner check. It comes only from the verified token. */
    partnerId?: string;
  }
}

interface EndpointParams {
  endpointId: string;
}

interface MessageParams extends EndpointParams {
  messageId: string;
}

interface FileParams {
  file: string;
}

interface PartnerParams {
  partnerId: string;
}

interface EndpointView {
  id: string;
  url: string;
  description: string;
  eventTypes: string[];
  auth: AuthOut;
  disabled: boolean;
  createdAt: string;
}

const PARTNER_KIND = 'partner';
/** The most replays of one partner in a minute, over all its endpoints. */
const REPLAYS_PER_PARTNER = 5;
const PENDING_HASH = 'pending';
const AUTH_METADATA_KEYS = ['authType', 'headerName', 'username'];
const PARTNER_ID_PATTERN = /^app_[A-Za-z0-9]{1,64}$/;
const ENDPOINT_ID_PATTERN = /^ep_[A-Za-z0-9]{1,64}$/;
// RFC 9110 makes the scheme name case-insensitive.
const BEARER_PATTERN = /^Bearer +(\S+) *$/i;
const REDACTED_PATHS = ['req.headers.authorization'];
// Fastify's default parameter limit. A longer path part is a router error.
const MAX_PARAM_LENGTH = 100;
const PAGE_HEADERS = {
  'content-security-policy': "default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
};

const INDEX_HTML = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const APP_JS = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const OPENAPI_YAML = readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8');
const PARTNER_KIT = buildPartnerKit();

/** A failure with a fixed code and status. Its message is safe to send. */
class PortalError extends Error {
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

const unauthorized = (): PortalError => new PortalError(401, 'UNAUTHORIZED', 'The token is missing or wrong.');
const conflict = (message: string): PortalError => new PortalError(409, 'CONFLICT', message);
const notFound = (message: string): PortalError => new PortalError(404, 'NOT_FOUND', message);
const invalid = (details: FieldError[]): PortalError =>
  new PortalError(400, 'VALIDATION_ERROR', 'The request breaks the contract.', details);
/** Gives the checked value, or throws the 400 that names each field. */
function valueOf<T>(checked: Checked<T>): T {
  if (!checked.ok) throw invalid(checked.details);
  return checked.value;
}

/** A Svix fault. It keeps the operation name and the Svix status for the log, never the Svix text. */
class UpstreamError extends PortalError {
  readonly operation: string;
  readonly svixStatus: number | undefined;
  /** The call ran into the SDK time limit. */
  readonly timedOut: boolean;

  constructor(operation: string, cause: unknown) {
    super(502, 'UPSTREAM_ERROR', 'The webhook service failed.');
    this.operation = operation;
    const code = isRecord(cause) ? cause['code'] : undefined;
    // The SDK reports its time limit as a DOMException, whose `code` is a legacy number and no HTTP status.
    this.svixStatus = typeof code === 'number' && code >= 100 && code <= 599 ? code : undefined;
    this.timedOut = cause instanceof Error && cause.name === 'TimeoutError';
  }

  /** Svix answered with a 4xx status, so it changed nothing. */
  get refused(): boolean {
    return this.svixStatus !== undefined && this.svixStatus >= 400 && this.svixStatus < 500;
  }
}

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

/** Maps any Svix fault to the fixed upstream error, so no Svix text reaches a reply or a log. */
function guarded(svix: PortalSvix): PortalSvix {
  const call = async <T>(operation: keyof PortalSvix, run: () => Promise<T>): Promise<T> => {
    try {
      return await run();
    } catch (cause) {
      throw new UpstreamError(operation, cause);
    }
  };
  return {
    createApplication: (name, metadata, uid) =>
      call('createApplication', () => svix.createApplication(name, metadata, uid)),
    getApplication: (appId) => call('getApplication', () => svix.getApplication(appId)),
    listApplications: () => call('listApplications', () => svix.listApplications()),
    setApplicationMetadata: (appId, metadata) => call('setApplicationMetadata', () => svix.setApplicationMetadata(appId, metadata)),
    deleteApplication: (appId) => call('deleteApplication', () => svix.deleteApplication(appId)),
    createEndpoint: (appId, input, uid) => call('createEndpoint', () => svix.createEndpoint(appId, input, uid)),
    listEndpoints: (appId) => call('listEndpoints', () => svix.listEndpoints(appId)),
    getEndpoint: (appId, endpointId) => call('getEndpoint', () => svix.getEndpoint(appId, endpointId)),
    setEndpointMetadata: (appId, endpointId, metadata) =>
      call('setEndpointMetadata', () => svix.setEndpointMetadata(appId, endpointId, metadata)),
    setEndpointHeaders: (appId, endpointId, headers) => call('setEndpointHeaders', () => svix.setEndpointHeaders(appId, endpointId, headers)),
    setEndpointDisabled: (appId, endpointId, disabled) =>
      call('setEndpointDisabled', () => svix.setEndpointDisabled(appId, endpointId, disabled)),
    deleteEndpoint: (appId, endpointId) => call('deleteEndpoint', () => svix.deleteEndpoint(appId, endpointId)),
    getEndpointSecret: (appId, endpointId) => call('getEndpointSecret', () => svix.getEndpointSecret(appId, endpointId)),
    updateEndpoint: (appId, endpointId, change) =>
      call('updateEndpoint', () => svix.updateEndpoint(appId, endpointId, change)),
    rotateEndpointSecret: (appId, endpointId) =>
      call('rotateEndpointSecret', () => svix.rotateEndpointSecret(appId, endpointId)),
    getEndpointHeaderNames: (appId, endpointId) =>
      call('getEndpointHeaderNames', () => svix.getEndpointHeaderNames(appId, endpointId)),
    listAttempts: (appId, endpointId, query) => call('listAttempts', () => svix.listAttempts(appId, endpointId, query)),
    getMessage: (appId, messageId) => call('getMessage', () => svix.getMessage(appId, messageId)),
    resendMessage: (appId, messageId, endpointId) =>
      call('resendMessage', () => svix.resendMessage(appId, messageId, endpointId)),
    recoverFailed: (appId, endpointId, since) => call('recoverFailed', () => svix.recoverFailed(appId, endpointId, since)),
    sendExample: (appId, endpointId, eventType) => call('sendExample', () => svix.sendExample(appId, endpointId, eventType)),
  };
}

/** What each create needs for its undo. */
interface UndoContext {
  undos: UndoRunner;
  log: FastifyBaseLogger;
}

interface CreateSteps<T> {
  createOperation: string;
  deleteOperation: string;
  /** Absent for an application, which is a partner itself. */
  partnerId?: string;
  create: (uid: string) => Promise<T>;
  /** The calls that complete the new record. They undo it themselves if one fails. */
  finish: (record: T) => Promise<void>;
  remove: (uid: string) => Promise<boolean>;
}

/**
 * Runs a create and the calls that complete it. If the create ends with no answer, Svix may hold a
 * record whose id the portal never got, so the undo deletes it by `uid`. Only this request ever sent
 * that random value, so the undo can match no record of another request, a retry included (ADR-0042).
 * The runner knows the create from before the call until the end, so a stop in between undoes it too.
 */
async function createOrUndo<T extends { id: string }>({ undos, log }: UndoContext, steps: CreateSteps<T>): Promise<T> {
  const uid = randomUUID();
  const { createOperation, deleteOperation, partnerId } = steps;
  const target: CreateTarget = { log, createOperation, deleteOperation, partnerId, remove: () => steps.remove(uid) };
  const tracked = undos.track(target);
  try {
    const record = await steps.create(uid).catch(async (error: unknown) => {
      if (error instanceof UpstreamError && !error.refused) await tracked.lost(error.timedOut);
      throw error;
    });
    target.partnerId ??= record.id;
    await steps.finish(record);
    return record;
  } finally {
    tracked.done();
  }
}

function bearerToken(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  return typeof header === 'string' ? BEARER_PATTERN.exec(header)?.[1] : undefined;
}

function isPartner(app: PartnerApp): boolean {
  return app.metadata['kind'] === PARTNER_KIND;
}

function partnerOf(request: FastifyRequest): string {
  if (request.partnerId === undefined) {
    throw new Error('A partner route ran without a verified partner.');
  }
  return request.partnerId;
}

function partnerSummary(app: PartnerApp) {
  return { id: app.id, name: app.name, createdAt: app.createdAt.toISOString() };
}

function endpointView(record: EndpointRecord): EndpointView {
  return {
    id: record.id,
    url: record.url,
    description: record.description,
    eventTypes: [...record.eventTypes],
    auth: authView(record.metadata),
    disabled: record.disabled,
    createdAt: record.createdAt.toISOString(),
  };
}

function withoutAuthMetadata(metadata: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(metadata).filter(([key]) => !AUTH_METADATA_KEYS.includes(key)));
}

function endpointIdOf(raw: string): string {
  if (!ENDPOINT_ID_PATTERN.test(raw)) {
    throw invalid([
      {
        field: 'endpointId',
        message: 'must look like ep_ followed by letters or digits',
      },
    ]);
  }
  return raw;
}

function partnerIdOf(raw: string): string {
  if (!PARTNER_ID_PATTERN.test(raw)) {
    throw invalid([
      {
        field: 'partnerId',
        message: 'must look like app_ followed by letters or digits',
      },
    ]);
  }
  return raw;
}

async function requireEndpoint(svix: PortalSvix, partnerId: string, endpointId: string): Promise<EndpointRecord> {
  const endpoint = await svix.getEndpoint(partnerId, endpointId);
  if (endpoint === undefined) throw notFound('The endpoint was not found.');
  return endpoint;
}

/** Svix takes a send to a disabled endpoint and delivers nothing, so the portal refuses it (ADR-0055). */
async function requireEnabled(svix: PortalSvix, partnerId: string, endpointId: string): Promise<EndpointRecord> {
  const endpoint = await requireEndpoint(svix, partnerId, endpointId);
  if (endpoint.disabled) throw conflict('The endpoint is disabled, so it gets no webhooks.');
  return endpoint;
}

/** Turns a Svix 422 into a 400 for the one field that Svix can refuse. Any other fault stays a 502. */
async function refusedAs<T>(issue: FieldError | undefined, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (issue !== undefined && error instanceof UpstreamError && error.svixStatus === 422) throw invalid([issue]);
    throw error;
  }
}

/** Checks the partner name. The body may hold only `name`. */
function partnerName(body: unknown): string {
  if (!isRecord(body)) {
    throw invalid([{ field: 'body', message: 'must be an object' }]);
  }
  const issues: FieldError[] = [];
  for (const key of Object.keys(body)) {
    if (key !== 'name') issues.push({ field: key, message: 'is not allowed here' });
  }
  const name = body['name'];
  // JSON Schema maxLength counts code points, not UTF-16 units.
  const length = typeof name === 'string' ? [...name].length : 0;
  if (typeof name !== 'string' || length < 1 || length > 100) {
    issues.push({ field: 'name', message: 'must be 1 to 100 characters' });
  } else {
    const broken = brokenTextIssue('name', name);
    if (broken !== undefined) issues.push(broken);
  }
  if (issues.length > 0 || typeof name !== 'string') throw invalid(issues);
  return name;
}

/**
 * Registers an endpoint so it never runs without its auth headers.
 * An endpoint that needs headers starts disabled and is enabled only after they are written.
 * Any failure after the create deletes the endpoint. A failed delete leaves it disabled and logs one line.
 */
async function registerEndpoint(
  svix: PortalSvix,
  undo: UndoContext,
  lock: KeyedLock,
  partnerId: string,
  input: EndpointInput,
): Promise<EndpointRecord> {
  const { url, description, eventTypes, auth } = input;
  const headers = authHeaders(auth);
  const needsHeaders = Object.keys(headers).length > 0;
  const created = await createOrUndo(undo, {
    createOperation: 'createEndpoint',
    deleteOperation: 'deleteEndpoint',
    partnerId,
    create: (uid) =>
      svix.createEndpoint(
        partnerId,
        { url, description, eventTypes, metadata: authMetadata(auth), disabled: needsHeaders },
        uid,
      ),
    finish: async (endpoint) => {
      if (!needsHeaders) return;
      try {
        // Svix ignores headers on create, so they are written with a separate call. Another call can
        // already list the endpoint, so the lock keeps its URL until the headers are there.
        await lock(`${partnerId}/${endpoint.id}`, async () => {
          await svix.setEndpointHeaders(partnerId, endpoint.id, headers);
          await svix.setEndpointDisabled(partnerId, endpoint.id, false);
        });
      } catch (error) {
        await undoQuietly(undo.log, () => svix.deleteEndpoint(partnerId, endpoint.id), partnerId);
        throw error;
      }
    },
    remove: (uid) => svix.deleteEndpoint(partnerId, uid),
  });
  // The create reply can say disabled, but every step has passed by now.
  return { ...created, disabled: false };
}

/**
 * Changes an endpoint. A new URL needs the auth again when Svix stores any header, so a stolen token
 * can't send a stored secret elsewhere. The new headers go first, so the new URL never gets the old
 * secret. If the update then fails, the same change sent again repairs it (ADR-0057).
 */
async function changeEndpoint(
  svix: PortalSvix,
  partnerId: string,
  endpoint: EndpointRecord,
  { auth, url: nextUrl, ...rest }: EndpointChange,
): Promise<EndpointRecord> {
  const { id } = endpoint;
  // An unchanged URL stays out of the write, so it can't undo a change of it elsewhere.
  const fields = nextUrl === undefined || nextUrl === endpoint.url ? rest : { ...rest, url: nextUrl };
  if (auth === undefined && 'url' in fields) {
    // A header can be there with no metadata after a failed change, and the other way round during a registration.
    const headerNames = (await svix.getEndpointHeaderNames(partnerId, id)) ?? [];
    if (headerNames.length > 0 || authView(endpoint.metadata).type !== 'none') {
      throw invalid([{ field: 'auth', message: 'is required with a new URL, because the endpoint has a stored secret' }]);
    }
  }
  if (auth !== undefined) await svix.setEndpointHeaders(partnerId, id, authHeaders(auth));
  const metadata = auth === undefined ? {} : { metadata: { ...withoutAuthMetadata(endpoint.metadata), ...authMetadata(auth) } };
  const update = { ...fields, ...metadata };
  if (Object.keys(update).length === 0) return endpoint;
  const changed = await svix.updateEndpoint(partnerId, id, update);
  if (changed === undefined) throw notFound('The endpoint was not found.');
  return changed;
}

/**
 * Replaces the token of a partner in two writes, so no fault leaves the partner without one that works
 * (ADR-0051). The first write accepts both tokens. The second drops the old one. If only the second
 * fails, the next token works whatever Svix stored, so the operator gets it and learns that the old
 * one may still work.
 */
async function reissueToken(svix: PortalSvix, log: FastifyBaseLogger, partner: PartnerApp) {
  const { id, metadata } = partner;
  const { token, sha256 } = issuePartnerToken(id);
  try {
    await svix.setApplicationMetadata(id, withStagedHash(metadata, sha256));
  } catch (error) {
    const unchanged = error instanceof UpstreamError && error.refused;
    if (!unchanged) await undoQuietly(log, () => svix.setApplicationMetadata(id, metadata), id);
    throw error;
  }
  try {
    await svix.setApplicationMetadata(id, { kind: PARTNER_KIND, tokenSha256: sha256 });
    return { token, oldTokenRevoked: true };
  } catch (error) {
    const svixStatus = error instanceof UpstreamError ? error.svixStatus : undefined;
    log.error({ operation: 'setApplicationMetadata', svixStatus, partnerId: id }, 'old partner token not revoked');
    return { token, oldTokenRevoked: false };
  }
}

function endpointTarget(request: FastifyRequest<{ Params: EndpointParams }>) {
  return {
    partnerId: partnerOf(request),
    endpointId: endpointIdOf(request.params.endpointId),
  };
}

/**
 * The request log entry names the route template, never the raw path, query, or a header, since a
 * caller can put a secret in each one (REQ-1204, REQ-2107). An unmatched request logs no url.
 */
function requestLogEntry(request: FastifyRequest) {
  return {
    method: request.method,
    url: request.routeOptions.url,
    remoteAddress: request.ip,
    remotePort: request.socket?.remotePort,
  };
}

/**
 * Answers a router error, such as a broken percent code or a path part over the parameter limit.
 * Fastify sends these to `frameworkErrors` before any route or hook runs, so the handler sets
 * nosniff itself. No reply or log line holds the raw path (ADR-0032).
 */
function sendRouterError(error: FastifyError, request: FastifyRequest, reply: FastifyReply): void {
  void reply.header('x-content-type-options', 'nosniff');
  if (error.statusCode === 400) {
    void reply.code(400).send(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
    return;
  }
  if (error.statusCode === 414) {
    void reply.code(404).send(errorBody('NOT_FOUND', 'The route does not exist.'));
    return;
  }
  request.log.error({ code: error.code }, 'router error');
  void reply.code(500).send(errorBody('INTERNAL_ERROR', 'An internal error occurred.'));
}

const RAW_ERROR_BODY = JSON.stringify(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
const RAW_ERROR_REPLY = [
  'HTTP/1.1 400 Bad Request',
  'Content-Type: application/json; charset=utf-8',
  'X-Content-Type-Options: nosniff',
  'Connection: close',
  `Content-Length: ${Buffer.byteLength(RAW_ERROR_BODY)}`,
  '',
  RAW_ERROR_BODY,
].join('\r\n');

/**
 * Answers raw HTTP that Node's parser refuses before Fastify routes it (ADR-0039). Every code,
 * an oversized header included, gets one 400 in the error envelope. The reply and the log never
 * hold the request bytes. A reset or a socket that cannot take a write gets no reply. The handler
 * destroys the socket and never throws.
 */
function clientErrorHandler(error: Error & { code?: string }, socket: Socket): void {
  try {
    if (error.code !== 'ECONNRESET' && socket.writable && !socket.destroyed) {
      socket.write(RAW_ERROR_REPLY);
    }
  } catch {
    // The socket failed mid-write. Destroying it below is all that is left to do.
  }
  try {
    socket.destroy();
  } catch {
    // A socket that cannot be destroyed is already gone.
  }
}

/**
 * Node answers an HTTP/1.1 request with no Host header with an empty 400 of its own, so the server
 * turns that check off and this hook answers it in the error envelope instead (ADR-0039).
 */
function registerHostCheck(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    const { httpVersionMajor, httpVersionMinor } = request.raw;
    const needsHost = httpVersionMajor > 1 || (httpVersionMajor === 1 && httpVersionMinor >= 1);
    if (!needsHost || request.headers.host !== undefined) return;
    return reply
      .code(400)
      .header('connection', 'close')
      .send(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
  });
}

/** Answers 404 before the body parser runs, so the body of an unknown route never decides the reply (ADR-0043). */
function registerEarlyNotFound(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    if (request.is404) return reply.code(404).send(errorBody('NOT_FOUND', 'The route does not exist.'));
  });
}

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

/**
 * Reads a JSON body as bytes, so no foreign letter turns into U+FFFD in Svix (ADR-0043). An empty
 * body reads as no body, so a bodyless call with a JSON content type works. The Fastify checks for
 * `__proto__` and `constructor` keys stay.
 */
function registerJsonParser(app: FastifyInstance): void {
  const parseJson = app.getDefaultJsonParser('error', 'error');
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (request, body, done) => {
    const text = isUtf8Charset(request.headers['content-type']) ? decodeUtf8(body as Buffer) : undefined;
    if (text === undefined) {
      done(Object.assign(new Error('The request body is not UTF-8 text.'), { statusCode: 400 }), undefined);
      return;
    }
    if (text === '') {
      done(null, undefined);
      return;
    }
    void parseJson(request, text, done);
  });
}

function sendPage(reply: FastifyReply, contentType: string, body: string) {
  return reply.headers(PAGE_HEADERS).type(contentType).send(body);
}

/**
 * Loads tracingPlugin, then declares the routes in a plugin that shares the root scope. Fastify
 * builds a route's request logger from the factory in force when the route is declared, so the
 * routes come after the plugin and the `incoming request` line carries the trace ids.
 */
function withTracing(app: FastifyInstance, declareRoutes: (app: FastifyInstance) => void): void {
  void app.register(tracingPlugin);
  void app.register(
    Object.assign(async (scope: FastifyInstance) => declareRoutes(scope), { [Symbol.for('skip-override')]: true }),
  );
}

/** Builds the portal HTTP server. Every route checks its token before it reads the body. */
export function buildApp(options: AppOptions): FastifyInstance {
  const { operatorToken, allowHttp, allowPrivateHosts = false, resolveHost = createHostResolver() } = options;
  const urlRules = { allowHttp, allowPrivateHosts };
  const svix = guarded(options.svix);
  const logging = { level: 'info', redact: REDACTED_PATHS, serializers: { req: requestLogEntry } };
  const app = Fastify({
    logger: options.logStream === undefined ? logging : { ...logging, stream: options.logStream },
    routerOptions: { maxParamLength: MAX_PARAM_LENGTH },
    frameworkErrors: sendRouterError,
    clientErrorHandler,
    ...serverOptions(options.tls),
    trustProxy: options.limits?.trustedProxies ?? false,
    // No contract lists 503, so a request that arrives during a stop gets its own reply (ADR-0041).
    return503OnClosing: false,
  });
  addStopRule(app);
  // The key names the partner too, so nobody holds up an endpoint of another partner.
  const lockEndpoint = createKeyedLock();
  const undos = createUndoRunner(options.undoWaitsMs ?? DEFAULT_UNDO_WAITS_MS);
  // onClose runs after the last reply. A create can still be open then, if its client has gone.
  app.addHook('onClose', () => undos.stop());

  // Every reply carries nosniff. Fastify skips onSend for router errors, so their handler sets it too (ADR-0032).
  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('x-content-type-options', 'nosniff');
    // Each /v1/ reply holds a token, a signing secret, or the data of one partner (REQ-2106).
    if (request.routeOptions.url?.startsWith('/v1/') === true) reply.header('cache-control', 'no-store');
    return payload;
  });
  registerHostCheck(app);
  const { requests = DEFAULT_REQUEST_LIMIT, failures = DEFAULT_FAILURE_LIMIT, now } = options.limits ?? {};
  const requestsByAddress = createLimiter(requests, now);
  const requestsByPartner = createLimiter(requests, now);
  const failuresByAddress = createLimiter(failures, now);
  // A replay can send thousands of messages, so each endpoint and each partner has a limit (ADR-0055).
  const replaysByEndpoint = createLimiter(1, now);
  const replaysByPartner = createLimiter(REPLAYS_PER_PARTNER, now);
  const messageReads = createGate();
  // Throws the 429 when there is a wait. The error handler sends it in the envelope.
  const refuseOver = (reply: FastifyReply, waitSeconds: number): void => {
    if (waitSeconds === 0) return;
    reply.header('retry-after', waitSeconds);
    throw new PortalError(429, RATE_LIMITED.code, RATE_LIMITED.message);
  };
  // /health skips every limit, so a health check never fails under load (ADR-0045).
  app.addHook('onRequest', async (request, reply) => {
    if (request.routeOptions.url !== '/health') refuseOver(reply, requestsByAddress.take(callerAddress(request.ip)));
  });
  registerEarlyNotFound(app);
  registerJsonParser(app);

  app.setErrorHandler((error: unknown, request, reply) => {
    if (error instanceof UpstreamError) {
      request.log.error({ operation: error.operation, svixStatus: error.svixStatus }, 'webhook service call failed');
    }
    if (error instanceof PortalError) {
      // Only a wrong token counts. A failed Svix call gives 502.
      // A request with no token guesses nothing, and any web page can send one, so it never counts (ADR-0045).
      if (error.statusCode === 401 && bearerToken(request) !== undefined) failuresByAddress.take(callerAddress(request.ip));
      return reply.code(error.statusCode).send(errorBody(error.code, error.message, error.details));
    }
    const status = statusOf(error);
    if (status !== undefined && status >= 400 && status < 500) {
      return reply.code(400).send(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
    }
    return reply.code(500).send(errorBody('INTERNAL_ERROR', 'An internal error occurred.'));
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).header('x-content-type-options', 'nosniff').send(errorBody('NOT_FOUND', 'The route does not exist.')),
  );

  const requireOperator = async (request: FastifyRequest): Promise<void> => {
    const token = bearerToken(request);
    if (token === undefined || !tokensMatch(token, operatorToken)) throw unauthorized();
  };

  const requirePartner = async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const token = bearerToken(request);
    const parsed = token === undefined ? undefined : parsePartnerToken(token);
    if (token === undefined || parsed === undefined) throw unauthorized();
    const partner = await svix.getApplication(parsed.partnerId);
    if (partner === undefined || !isPartner(partner)) throw unauthorized();
    if (!isTokenOf(partner.metadata, token)) throw unauthorized();
    refuseOver(reply, requestsByPartner.take(partner.id));
    request.partnerId = partner.id;
  };

  // Runs before the token check, so a blocked address gets no judgement and costs no Svix read.
  const refuseBlocked = async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    refuseOver(reply, failuresByAddress.blocked(callerAddress(request.ip)));
  };

  // One text covers a private name, an unknown one, and a DNS fault, so no partner can map the network (ADR-0050).
  const isAllowedHost = async (url: string): Promise<boolean> =>
    allowPrivateHosts || isPublicHost(new URL(url).hostname, resolveHost);
  const requireAllowedHost = async (url: string): Promise<void> => {
    if (await isAllowedHost(url)) return;
    throw invalid([{ field: 'url', message: 'must name a host whose DNS addresses are all public' }]);
  };

  const operatorOnly = { onRequest: [refuseBlocked, requireOperator] };
  const partnerOnly = { onRequest: [refuseBlocked, requirePartner] };

  withTracing(app, (app) => {
    // Public routes.

    app.get('/health', async () => ({ status: 'ok' }));

    app.get('/', async (_request, reply) => sendPage(reply, 'text/html; charset=utf-8', INDEX_HTML));

    app.get('/app.js', async (_request, reply) => sendPage(reply, 'text/javascript; charset=utf-8', APP_JS));

    app.get('/openapi.yaml', async (_request, reply) => reply.type('application/yaml; charset=utf-8').send(OPENAPI_YAML));

    // The partner kit (ADR-0066). It holds no partner data, so it needs no token.

    app.get('/developers', async (_request, reply) => sendPage(reply, 'text/html; charset=utf-8', PARTNER_KIT.page));

    app.get('/developers.css', async (_request, reply) => sendPage(reply, 'text/css; charset=utf-8', PARTNER_KIT.css));

    for (const kind of ['schemas', 'samples'] as const) {
      app.get<{ Params: FileParams }>(`/developers/${kind}/:file`, async (request, reply) => {
        const file = PARTNER_KIT[kind].get(request.params.file);
        if (file === undefined) throw notFound('The file was not found.');
        return sendPage(reply, file.contentType, file.body);
      });
    }

    // Operator routes.

    app.post('/v1/partners', operatorOnly, async (request, reply) => {
      const name = partnerName(request.body);
      let token = '';
      const created = await createOrUndo(
        { undos, log: request.log },
        {
          createOperation: 'createApplication',
          deleteOperation: 'deleteApplication',
          create: (uid) => svix.createApplication(name, { kind: PARTNER_KIND, tokenSha256: PENDING_HASH }, uid),
          finish: async ({ id }) => {
            const issued = issuePartnerToken(id);
            try {
              await svix.setApplicationMetadata(id, { kind: PARTNER_KIND, tokenSha256: issued.sha256 });
            } catch (error) {
              // A partner without its token hash would be listed yet unusable, and a retry would make a second one.
              await undoQuietly(request.log, () => svix.deleteApplication(id), id);
              throw error;
            }
            token = issued.token;
          },
          remove: (uid) => svix.deleteApplication(uid),
        },
      );
      return reply.code(201).send({
        id: created.id,
        name: created.name,
        createdAt: created.createdAt.toISOString(),
        token,
      });
    });

    app.get('/v1/partners', operatorOnly, async () => {
      const apps = await svix.listApplications();
      return { data: apps.filter(isPartner).map(partnerSummary) };
    });

    app.post<{ Params: PartnerParams }>('/v1/partners/:partnerId/token', operatorOnly, async (request, reply) => {
      const partner = await svix.getApplication(partnerIdOf(request.params.partnerId));
      if (partner === undefined || !isPartner(partner)) throw notFound('The partner was not found.');
      const { token, oldTokenRevoked } = await reissueToken(svix, request.log, partner);
      return reply.send({ ...partnerSummary(partner), token, oldTokenRevoked });
    });

    // Partner routes. The partner id comes only from the verified token.

    app.get('/v1/event-types', partnerOnly, async () => ({
      data: [...EVENT_TYPES],
    }));

    app.post('/v1/endpoints', partnerOnly, async (request, reply) => {
      const partnerId = partnerOf(request);
      const input = valueOf(checkEndpointInput(request.body, urlRules));
      await requireAllowedHost(input.url);
      const endpoint = await registerEndpoint(svix, { undos, log: request.log }, lockEndpoint, partnerId, input);
      return reply.code(201).send(endpointView(endpoint));
    });

    app.get('/v1/endpoints', partnerOnly, async (request) => {
      const endpoints = await svix.listEndpoints(partnerOf(request));
      return { data: endpoints.map(endpointView) };
    });

    app.get<{ Params: EndpointParams }>('/v1/endpoints/:endpointId', partnerOnly, async (request) => {
      const { partnerId, endpointId } = endpointTarget(request);
      return endpointView(await requireEndpoint(svix, partnerId, endpointId));
    });

    app.patch<{ Params: EndpointParams }>('/v1/endpoints/:endpointId', partnerOnly, async (request) => {
      const { partnerId, endpointId } = endpointTarget(request);
      const change = valueOf(checkEndpointChange(request.body, urlRules));
      return lockEndpoint(`${partnerId}/${endpointId}`, async () => {
        const endpoint = await requireEndpoint(svix, partnerId, endpointId);
        if (change.url !== undefined && change.url !== endpoint.url) await requireAllowedHost(change.url);
        return endpointView(await changeEndpoint(svix, partnerId, endpoint, change));
      });
    });

    app.post<{ Params: EndpointParams }>('/v1/endpoints/:endpointId/enable', partnerOnly, async (request) => {
      const { partnerId, endpointId } = endpointTarget(request);
      return lockEndpoint(`${partnerId}/${endpointId}`, async () => {
        const endpoint = await requireEndpoint(svix, partnerId, endpointId);
        if (!endpoint.disabled) return endpointView(endpoint);
        // The rules or the DNS records can have changed since the partner stored the URL.
        if (!checkEndpointChange({ url: endpoint.url }, urlRules).ok || !(await isAllowedHost(endpoint.url))) {
          throw conflict('The URL of the endpoint breaks the rules for a new endpoint. Change the URL, and then turn it on.');
        }
        // A registration that failed halfway leaves a disabled endpoint with no header (ADR-0057).
        const headerNames = await svix.getEndpointHeaderNames(partnerId, endpointId);
        if (headerNames !== undefined && lacksAuthHeader(endpoint.metadata, headerNames)) {
          throw conflict('The endpoint has no stored auth secret. Set its auth again, and then turn it on.');
        }
        const enabled = await svix.updateEndpoint(partnerId, endpointId, { disabled: false });
        if (enabled === undefined) throw notFound('The endpoint was not found.');
        return endpointView(enabled);
      });
    });

    app.post<{ Params: EndpointParams }>('/v1/endpoints/:endpointId/secret/rotate', partnerOnly, async (request) => {
      const { partnerId, endpointId } = endpointTarget(request);
      const rotation = await svix.rotateEndpointSecret(partnerId, endpointId);
      if (rotation === undefined) throw notFound('The endpoint was not found.');
      if (rotation.limited) {
        throw conflict('The endpoint got ten new secrets in 24 hours. Try again when the oldest one is a day old.');
      }
      return { key: rotation.key };
    });

    app.put<{ Params: EndpointParams }>('/v1/endpoints/:endpointId/auth', partnerOnly, async (request, reply) => {
      const { partnerId, endpointId } = endpointTarget(request);
      const checked = checkAuth(request.body, '');
      if (!checked.ok) throw invalid(checked.details);
      const auth = checked.value;
      return lockEndpoint(`${partnerId}/${endpointId}`, async () => {
        const endpoint = await requireEndpoint(svix, partnerId, endpointId);

        const metadata = {
          ...withoutAuthMetadata(endpoint.metadata),
          ...authMetadata(auth),
        };
        // Metadata goes first: the portal can restore old metadata, but never holds the old header secrets (ADR-0036).
        try {
          await svix.setEndpointMetadata(partnerId, endpointId, metadata);
          // An empty header set clears the old headers, so the endpoint never keeps the previous auth.
          await svix.setEndpointHeaders(partnerId, endpointId, authHeaders(auth));
        } catch (error) {
          // A refused metadata write changed nothing. With any other failure, Svix may hold the new metadata.
          const unchanged = error instanceof UpstreamError && error.operation === 'setEndpointMetadata' && error.refused;
          if (!unchanged) {
            await undoQuietly(
              request.log,
              () => svix.setEndpointMetadata(partnerId, endpointId, endpoint.metadata),
              partnerId,
            );
          }
          throw error;
        }
        return reply.send(endpointView({ ...endpoint, metadata }));
      });
    });

    app.get<{ Params: EndpointParams }>('/v1/endpoints/:endpointId/secret', partnerOnly, async (request) => {
      const { partnerId, endpointId } = endpointTarget(request);
      const key = await svix.getEndpointSecret(partnerId, endpointId);
      if (key === undefined) throw notFound('The endpoint was not found.');
      return { key };
    });

    app.get<{ Params: EndpointParams }>('/v1/endpoints/:endpointId/attempts', partnerOnly, async (request) => {
      const { partnerId, endpointId } = endpointTarget(request);
      const query = valueOf(checkAttemptQuery(request.query));
      const issue = query.cursor === undefined ? undefined : { field: 'cursor', message: 'must be the nextCursor of an earlier page' };
      const page = await refusedAs(issue, () => readAttempts(svix, messageReads, partnerId, endpointId, query));
      if (page === undefined) throw notFound('The endpoint was not found.');
      return page;
    });

    app.post<{ Params: MessageParams }>(
      '/v1/endpoints/:endpointId/messages/:messageId/retry',
      partnerOnly,
      async (request, reply) => {
        const { partnerId, endpointId } = endpointTarget(request);
        const messageId = valueOf(checkMessageId(request.params.messageId));
        await requireEnabled(svix, partnerId, endpointId);
        if (!(await svix.resendMessage(partnerId, messageId, endpointId))) throw notFound('The message was not found.');
        return reply.code(202).send({ messageId });
      },
    );

    app.post<{ Params: EndpointParams }>('/v1/endpoints/:endpointId/replay', partnerOnly, async (request, reply) => {
      const { partnerId, endpointId } = endpointTarget(request);
      const since = valueOf(checkReplay(request.body));
      await requireEnabled(svix, partnerId, endpointId);
      if (!(await receiverWorks(svix, partnerId, endpointId))) {
        throw conflict(
          'The newest delivery to this endpoint has not arrived. Fix the receiver, send a test event, and then replay.',
        );
      }
      refuseOver(reply, replaysByEndpoint.take(endpointId));
      refuseOver(reply, replaysByPartner.take(partnerId));
      const started = await refusedAs(SINCE_ISSUE, () => svix.recoverFailed(partnerId, endpointId, since));
      if (!started) throw notFound('The endpoint was not found.');
      return reply.code(202).send({ since: since.toISOString() });
    });

    app.post<{ Params: EndpointParams }>('/v1/endpoints/:endpointId/test', partnerOnly, async (request, reply) => {
      const { partnerId, endpointId } = endpointTarget(request);
      const endpoint = await requireEnabled(svix, partnerId, endpointId);
      const eventType = valueOf(checkTestEvent(request.body, EVENT_TYPES, endpoint.eventTypes));
      const messageId = await svix.sendExample(partnerId, endpointId, eventType);
      // Svix answers 404 too when the dispatcher has not registered the type yet.
      if (messageId === undefined) throw notFound('The endpoint or the event type was not found.');
      return reply.code(202).send({ messageId });
    });

    app.delete<{ Params: EndpointParams }>('/v1/endpoints/:endpointId', partnerOnly, async (request, reply) => {
      const { partnerId, endpointId } = endpointTarget(request);
      const deleted = await svix.deleteEndpoint(partnerId, endpointId);
      if (!deleted) throw notFound('The endpoint was not found.');
      return reply.code(204).send();
    });
  });

  return app;
}
