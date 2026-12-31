import type { Attributes } from '@opentelemetry/api';
import type { ExportResult } from '@opentelemetry/core';
import type { ReadableSpan, SpanExporter } from '@opentelemetry/sdk-trace';

/**
 * The only span attribute keys that leave the process. A header, query string, body, token,
 * or secret has no key here, so none reaches the collector (ADR-0026).
 */
export const ATTRIBUTE_ALLOWLIST: ReadonlySet<string> = new Set([
  'service.name',
  'http.request.method',
  'http.route',
  'http.response.status_code',
  'server.address',
  'server.port',
  'event.type',
  'event.id',
  'svix.message.id',
]);

function allowlisted(attributes: Attributes): Attributes {
  return Object.fromEntries(Object.entries(attributes).filter(([key]) => ATTRIBUTE_ALLOWLIST.has(key)));
}

/**
 * Returns a view of the span with only allowlisted attributes on the span, its events, and its
 * links. The status keeps its code only, because a client library puts error text in its message. The view keeps the span as its prototype, so `spanContext()` and every other field
 * still read from the original.
 */
export function filterSpan(span: ReadableSpan): ReadableSpan {
  return Object.create(span, {
    attributes: { value: allowlisted(span.attributes) },
    status: { value: { code: span.status.code } },
    events: { value: span.events.map((event) => ({ ...event, attributes: allowlisted(event.attributes ?? {}) })) },
    links: { value: span.links.map((link) => ({ ...link, attributes: allowlisted(link.attributes ?? {}) })) },
  }) as ReadableSpan;
}

/** Wraps an exporter so that each span it sends carries allowlisted attributes only. */
export function allowlistExporter(inner: SpanExporter): SpanExporter {
  return {
    export: (spans: ReadableSpan[], resultCallback: (result: ExportResult) => void) =>
      inner.export(spans.map(filterSpan), resultCallback),
    shutdown: () => inner.shutdown(),
    forceFlush: () => inner.forceFlush?.() ?? Promise.resolve(),
  };
}
