import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { NodeSDK } from "@opentelemetry/sdk-node";
import type { Env } from "./logger.ts";

export const DEFAULT_TRACES_ENDPOINT = "http://localhost:4318/v1/traces";

/** Export timeout, so shutdown never waits long on an absent collector. */
const EXPORT_TIMEOUT_MS = 2000;

export interface TracingOptions {
  readonly serviceName: string;
  /** OTLP HTTP traces URL. Falls back to `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, then the default. */
  readonly endpoint?: string;
  /** Load the Node auto-instrumentations. Defaults to true. */
  readonly instrumentations?: boolean;
  /** Receives a flush or export error from shutdown. Defaults to one line on stderr. */
  readonly onShutdownError?: (error: unknown) => void;
}

export interface ResolvedTracingOptions {
  readonly serviceName: string;
  readonly endpoint: string;
  readonly disabled: boolean;
}

export interface TracingHandle {
  /** Flushes pending spans and stops the SDK. Never rejects. */
  shutdown(): Promise<void>;
}

export function resolveTracingOptions(options: TracingOptions, env: Env = process.env): ResolvedTracingOptions {
  return {
    serviceName: options.serviceName,
    endpoint: options.endpoint ?? env["OTEL_EXPORTER_OTLP_TRACES_ENDPOINT"] ?? DEFAULT_TRACES_ENDPOINT,
    disabled: env["OTEL_SDK_DISABLED"]?.trim().toLowerCase() === "true",
  };
}

/** Starts the OpenTelemetry Node SDK with an OTLP HTTP trace exporter. */
export function startTracing(options: TracingOptions, env: Env = process.env): TracingHandle {
  const resolved = resolveTracingOptions(options, env);
  if (resolved.disabled) {
    return { shutdown: () => Promise.resolve() };
  }

  const sdk = new NodeSDK({
    serviceName: resolved.serviceName,
    traceExporter: new OTLPTraceExporter({ url: resolved.endpoint, timeoutMillis: EXPORT_TIMEOUT_MS }),
    instrumentations: options.instrumentations === false ? [] : [getNodeAutoInstrumentations()],
  });
  sdk.start();

  const onShutdownError = options.onShutdownError ?? reportShutdownError;
  return {
    shutdown: async () => {
      try {
        await sdk.shutdown();
      } catch (error) {
        onShutdownError(error);
      }
    },
  };
}

function reportShutdownError(error: unknown): void {
  const reason = error instanceof Error ? error.message : String(error);
  process.stderr.write(`platform-telemetry: trace export failed at shutdown: ${reason}\n`);
}
