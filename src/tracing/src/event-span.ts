import { context, ROOT_CONTEXT, SpanKind, SpanStatusCode, trace, type Context } from '@opentelemetry/api';
import { fromXrayHeader, toXrayHeader } from './xray-header.js';

const TRACER_NAME = '@svix-webhooks-experiment/tracing';

/** The two event fields a publish or process span records. No payload field reaches a span. */
export interface TracedEvent {
  id: string;
  type: string;
}

/** The span of one event in `core-api` or the dispatcher. With tracing off every method does nothing. */
export interface EventSpan {
  /** The X-Ray header that names this span as the parent. Empty when tracing is off. */
  readonly xrayHeader: string;
  /** Runs `work` with this span active, so a `fetch` inside it makes a child client span. */
  run<T>(work: () => T): T;
  /** Ends the span, with status error when `failed`. Only the first call counts. */
  end(failed?: boolean): void;
}

function startEventSpan(verb: string, kind: SpanKind, event: TracedEvent, parent: Context): EventSpan {
  const span = trace.getTracer(TRACER_NAME).startSpan(
    `${verb} ${event.type}`,
    { kind, attributes: { 'event.type': event.type, 'event.id': event.id } },
    parent,
  );
  const active = trace.setSpan(parent, span);
  let isEnded = false;
  return {
    xrayHeader: span.isRecording() ? toXrayHeader(span.spanContext()) : '',
    run: (work) => context.with(active, work),
    end(failed = false) {
      if (isEnded) return;
      isEnded = true;
      if (failed) span.setStatus({ code: SpanStatusCode.ERROR });
      span.end();
    },
  };
}

/**
 * Starts the producer span `publish {event type}` under the active span, such as a request's
 * server span. Its `xrayHeader` rides on the `PutEvents` entry as `TraceHeader` (ADR-0027).
 */
export function startPublishSpan(event: TracedEvent): EventSpan {
  return startEventSpan('publish', SpanKind.PRODUCER, event, context.active());
}

/**
 * Starts the consumer span `process {event type}` under the X-Ray header SQS returns as
 * `AWSTraceHeader`. A missing or malformed header starts a new trace.
 */
export function startProcessSpan(event: TracedEvent, traceHeader: string | undefined): EventSpan {
  const remote = fromXrayHeader(traceHeader);
  const parent = remote === undefined ? ROOT_CONTEXT : trace.setSpanContext(ROOT_CONTEXT, remote);
  return startEventSpan('process', SpanKind.CONSUMER, event, parent);
}

/**
 * Records a Svix message id on the active span as a `svix message created` event. One event may
 * go to many applications, so each id is its own span event. Does nothing with no active span.
 */
export function recordSvixMessageId(messageId: string): void {
  trace.getActiveSpan()?.addEvent('svix message created', { 'svix.message.id': messageId });
}

/**
 * Sets the event id, the event type, and the Svix message id on the active span.
 * The receiver calls it after its checks, so only verified values reach the span.
 */
export function recordDeliveryAttributes(event: TracedEvent, svixMessageId: string): void {
  trace.getActiveSpan()?.setAttributes({
    'event.id': event.id,
    'event.type': event.type,
    'svix.message.id': svixMessageId,
  });
}
