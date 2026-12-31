import type { IncomingMessage } from 'node:http';
import {
  context,
  isSpanContextValid,
  propagation,
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
  trace,
  type Context,
  type Link,
  type Span,
} from '@opentelemetry/api';
import {
  ATTR_HTTP_REQUEST_METHOD,
  ATTR_HTTP_RESPONSE_STATUS_CODE,
  ATTR_HTTP_ROUTE,
} from '@opentelemetry/semantic-conventions';
import type {
  FastifyInstance,
  FastifyPluginCallback,
  FastifyReply,
  FastifyRequest,
  HookHandlerDoneFunction,
} from 'fastify';

type ChildLoggerFactory = FastifyInstance['childLoggerFactory'];

const TRACER_NAME = '@svix-webhooks-experiment/tracing';

interface ServerSpan {
  span: Span;
  /** The context with the server span active. Hooks and the route handler run in it. */
  context: Context;
}

/** The open server span of each raw request. Keyed weakly, so a lost request leaks nothing. */
const serverSpans = new WeakMap<IncomingMessage, ServerSpan>();

const LOOPBACK = /^(?:::ffff:)?127\.|^::1$/;

/** True for a caller on this host with no proxy between, such as a BFF that calls its receiver (ADR-0064). */
function isLocalCaller({ socket, headers }: IncomingMessage): boolean {
  const isForwarded = headers['x-forwarded-for'] !== undefined || headers['forwarded'] !== undefined;
  return !isForwarded && LOOPBACK.test(socket.remoteAddress ?? '');
}

/** Points at the trace that an outside caller named. It holds the ids only. */
function linksTo(remote: Context): Link[] {
  const named = trace.getSpanContext(remote);
  if (named === undefined || !isSpanContextValid(named)) return [];
  const { traceId, spanId, traceFlags } = named;
  return [{ context: { traceId, spanId, traceFlags, isRemote: true } }];
}

/**
 * Starts the server span for a raw request. A local caller keeps its trace. Any other request
 * gets a new trace, with a link to the one it named. Returns undefined when tracing is off.
 */
function startServerSpan(raw: IncomingMessage): ServerSpan | undefined {
  const method = raw.method ?? 'GET';
  const remote = propagation.extract(ROOT_CONTEXT, raw.headers);
  const isLocal = isLocalCaller(raw);
  const parent = isLocal ? remote : ROOT_CONTEXT;
  const span = trace.getTracer(TRACER_NAME).startSpan(
    method,
    { kind: SpanKind.SERVER, attributes: { [ATTR_HTTP_REQUEST_METHOD]: method }, links: isLocal ? [] : linksTo(remote) },
    parent,
  );
  if (!span.isRecording()) return undefined;
  const entry = { span, context: trace.setSpan(parent, span) };
  serverSpans.set(raw, entry);
  return entry;
}

/** The two log fields of REQ-804, and no other. */
function logIds(span: Span): { trace_id: string; span_id: string } {
  const { traceId, spanId } = span.spanContext();
  return { trace_id: traceId, span_id: spanId };
}

/**
 * Wraps the instance's child logger factory. Fastify builds each request logger before it
 * writes `incoming request`, so the span starts here and its ids join that first line.
 */
function tracingLoggerFactory(previous: ChildLoggerFactory): ChildLoggerFactory {
  return function (this: FastifyInstance, logger, bindings, options, raw) {
    const entry = startServerSpan(raw);
    const traced = entry === undefined ? bindings : { ...bindings, ...logIds(entry.span) };
    return previous.call(this, logger, traced, options, raw);
  };
}

/**
 * Finds the span the logger factory started. A route declared before the plugin loaded kept
 * the old factory, so its span starts here and the ids bind from this hook on.
 */
function serverSpanOf(request: FastifyRequest, reply: FastifyReply): ServerSpan | undefined {
  const started = serverSpans.get(request.raw);
  if (started !== undefined) return started;
  const entry = startServerSpan(request.raw);
  if (entry !== undefined) {
    const log = request.log.child(logIds(entry.span));
    request.log = log;
    reply.log = log;
  }
  return entry;
}

function onRequest(request: FastifyRequest, reply: FastifyReply, done: HookHandlerDoneFunction): void {
  const entry = serverSpanOf(request, reply);
  if (entry === undefined) return done();
  const route = request.routeOptions.url;
  if (route !== undefined) {
    entry.span.updateName(`${request.method} ${route}`);
    entry.span.setAttribute(ATTR_HTTP_ROUTE, route);
  }
  context.with(entry.context, done);
}

/**
 * Body parsing runs in the socket's context, so the span context is entered again before the
 * handler. `trace.getActiveSpan()` and outgoing `fetch` calls then see the server span.
 */
function preHandler(request: FastifyRequest, _reply: FastifyReply, done: HookHandlerDoneFunction): void {
  const entry = serverSpans.get(request.raw);
  if (entry === undefined) return done();
  context.with(entry.context, done);
}

function endServerSpan(request: FastifyRequest, statusCode: number | undefined): void {
  const entry = serverSpans.get(request.raw);
  if (entry === undefined) return;
  serverSpans.delete(request.raw);
  if (statusCode !== undefined) {
    entry.span.setAttribute(ATTR_HTTP_RESPONSE_STATUS_CODE, statusCode);
    if (statusCode >= 500) entry.span.setStatus({ code: SpanStatusCode.ERROR });
  }
  entry.span.end();
}

const plugin: FastifyPluginCallback = (app, _options, done) => {
  app.setChildLoggerFactory(tracingLoggerFactory(app.childLoggerFactory));
  app.addHook('onRequest', onRequest);
  app.addHook('preHandler', preHandler);
  app.addHook('onResponse', async (request, reply) => endServerSpan(request, reply.statusCode));
  app.addHook('onRequestAbort', async (request) => endServerSpan(request, undefined));
  done();
};

/**
 * A Fastify plugin that makes one server span per request, named `{method} {route template}`
 * or `{method}` for an unmatched route. It continues the `traceparent` of a caller on this host,
 * and links to that of any other caller. It marks a 5xx reply as an error, and binds `trace_id` and `span_id` to the request logger.
 *
 * It applies to the whole instance. Register it with `await app.register(tracingPlugin)` before
 * the routes, so that the `incoming request` line carries the ids as well. With tracing off it
 * starts no span and adds no log field.
 */
export const tracingPlugin = Object.assign(plugin, {
  [Symbol.for('skip-override')]: true,
  [Symbol.for('fastify.display-name')]: 'tracing',
});
