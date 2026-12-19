// Test helpers for the services' unit tests, so no service imports an OpenTelemetry package (ADR-0026).
export { SpanKind } from '@opentelemetry/api';
export { InMemorySpanExporter, type ReadableSpan } from '@opentelemetry/sdk-trace';
