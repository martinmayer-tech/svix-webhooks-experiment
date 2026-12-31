import { context, propagation, trace } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { CompositePropagator, ExportResultCode, W3CTraceContextPropagator, type ExportResult } from '@opentelemetry/core';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { AWSXRayIdGenerator } from '@opentelemetry/id-generator-aws-xray';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { AWSXRayPropagator } from '@opentelemetry/propagator-aws-xray';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { AlwaysOnSampler, BatchSpanProcessor, TracerProvider, type ReadableSpan, type SpanExporter } from '@opentelemetry/sdk-trace';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import { allowlistExporter } from './export-filter.js';
import { loadTracingSettings, type TracingOn } from './settings.js';

/** The tracing handle a service keeps from its start to its shutdown. */
export interface Tracing {
  /** False when the endpoint is unset or `OTEL_SDK_DISABLED` is true. */
  readonly enabled: boolean;
  /** Flushes the open batch and stops tracing. Resolves within 2 s, even with the collector down. */
  shutdown(): Promise<void>;
}

export interface TracingOptions {
  /** Replaces the OTLP/HTTP exporter. Tests pass an in-memory exporter. */
  exporter?: SpanExporter;
}

/** Each export and the shutdown flush give up after this long, so a dead collector never holds a stop. */
const EXPORT_TIMEOUT_MILLIS = 1000;
const REPEAT_MILLIS = 60_000;
const SHUTDOWN_BUDGET_MILLIS = 2000;

let isStarted = false;

const TRACING_OFF: Tracing = { enabled: false, shutdown: async () => undefined };

/**
 * Wraps an exporter so that a run of failed exports logs one warning a minute that names the endpoint
 * origin. The repeat keeps an alarm on for as long as the fault lasts. A success ends the run. The spans of a failed batch are dropped.
 */
function warnOnFailure(inner: SpanExporter, origin: string): SpanExporter {
  let warnedAt: number | undefined;
  return {
    export: (spans: ReadableSpan[], resultCallback: (result: ExportResult) => void) =>
      inner.export(spans, (result) => {
        if (result.code !== ExportResultCode.FAILED) warnedAt = undefined;
        else if (warnedAt === undefined || Date.now() - warnedAt >= REPEAT_MILLIS) {
          warnedAt = Date.now();
          console.warn(`Trace export to ${origin} failed. Spans are dropped until the collector answers.`);
        }
        resultCallback(result);
      }),
    shutdown: () => inner.shutdown(),
    forceFlush: () => inner.forceFlush?.() ?? Promise.resolve(),
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms).unref());
}

function startProvider(serviceName: string, settings: TracingOn, options: TracingOptions): TracerProvider {
  const exporter =
    options.exporter ?? new OTLPTraceExporter({ url: `${settings.endpoint}/v1/traces`, timeoutMillis: EXPORT_TIMEOUT_MILLIS });
  const processor = new BatchSpanProcessor({
    exporter: allowlistExporter(warnOnFailure(exporter, new URL(settings.endpoint).origin)),
    scheduledDelayMillis: settings.scheduledDelayMillis,
    maxExportBatchSize: settings.maxExportBatchSize,
    exportTimeoutMillis: EXPORT_TIMEOUT_MILLIS,
  });
  return new TracerProvider({
    resource: resourceFromAttributes({ [ATTR_SERVICE_NAME]: serviceName }),
    // The default sampler follows the flag of the caller, which could then hide its request (ADR-0064).
    sampler: new AlwaysOnSampler(),
    idGenerator: new AWSXRayIdGenerator(),
    spanProcessors: [processor],
  });
}

/**
 * Registers the provider, the async hooks context manager, the W3C and X-Ray propagators, and
 * the undici instrumentation for the whole process. Returns the function that undoes it.
 */
function registerGlobals(provider: TracerProvider): () => void {
  context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
  propagation.setGlobalPropagator(
    new CompositePropagator({ propagators: [new W3CTraceContextPropagator(), new AWSXRayPropagator()] }),
  );
  trace.setGlobalTracerProvider(provider);
  const unregisterInstrumentations = registerInstrumentations({
    tracerProvider: provider,
    // No header becomes a span attribute. The export filter would drop one anyway.
    instrumentations: [new UndiciInstrumentation({ headersToSpanAttributes: { requestHeaders: [], responseHeaders: [] } })],
  });
  return () => {
    unregisterInstrumentations();
    trace.disable();
    propagation.disable();
    context.disable();
  };
}

/**
 * Starts tracing for one service from `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SDK_DISABLED`, and
 * `OTEL_BSP_SCHEDULE_DELAY` in `env`. With tracing on, it registers the tracer provider, the
 * async hooks context manager, the W3C and X-Ray propagators, and the undici instrumentation.
 *
 * @param serviceName the `service.name` of every span, such as `core-api`.
 * @param env the environment to read, normally `process.env`.
 * @param options test seams only.
 * @returns the handle whose `shutdown()` flushes the open batch.
 * @throws Error naming the variable when a value is bad, or when tracing has already started.
 */
export function startTracing(
  serviceName: string,
  env: Record<string, string | undefined>,
  options: TracingOptions = {},
): Tracing {
  const settings = loadTracingSettings(env);
  if (!settings.enabled) return TRACING_OFF;
  if (isStarted) throw new Error('Tracing has already started in this process.');

  const provider = startProvider(serviceName, settings, options);
  const unregisterGlobals = registerGlobals(provider);
  isStarted = true;

  let stopping: Promise<void> | undefined;
  const stop = async (): Promise<void> => {
    // A failed flush is an export failure, which warnOnFailure has already reported once.
    const flushed = provider.shutdown().catch(() => undefined);
    await Promise.race([flushed, sleep(SHUTDOWN_BUDGET_MILLIS)]);
    unregisterGlobals();
    isStarted = false;
  };
  return {
    enabled: true,
    shutdown: () => (stopping ??= stop()),
  };
}
