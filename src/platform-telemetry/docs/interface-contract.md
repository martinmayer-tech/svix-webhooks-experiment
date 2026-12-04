# platform-telemetry: Interface contract

Last updated: 0000002-platform-skeleton

Package: `@svix-webhooks-experiment/platform-telemetry`. Entry: `src/index.ts`, run through `tsx` or Vitest.

## createLogger(options, env?)

| Option | Type | Default |
|--------|------|---------|
| `service` | string | required |
| `version` | string | required |
| `level` | string | `LOG_LEVEL`, then `info` |
| `destination` | pino `DestinationStream` | stdout |

Returns a pino `Logger`. Each record holds `level`, `time`, `service`, `version`, and `msg`.

## startTracing(options, env?)

| Option | Type | Default |
|--------|------|---------|
| `serviceName` | string | required |
| `endpoint` | string | `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, then `http://localhost:4318/v1/traces` |
| `instrumentations` | boolean | `true`, loads the Node auto-instrumentations |
| `onShutdownError` | `(error) => void` | writes one line to stderr |

Returns `{ shutdown(): Promise<void> }`. `shutdown` flushes and stops the SDK and never rejects. With `OTEL_SDK_DISABLED=true`, `startTracing` starts nothing and returns a no-op handle.

## resolveLogLevel and resolveTracingOptions

Pure helpers that apply the defaults above. Tests and callers may use them to read the effective settings.
