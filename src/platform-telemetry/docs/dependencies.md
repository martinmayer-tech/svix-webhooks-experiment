# platform-telemetry: Dependencies

Last updated: 0000002-platform-skeleton

| Dependency | Version | Kind | Purpose |
|------------|---------|------|---------|
| `pino` | 10.4.0 | library | JSON logging |
| `@opentelemetry/api` | 1.10.0 | library | Tracing API for callers |
| `@opentelemetry/sdk-node` | 0.302.0 | library | Node SDK |
| `@opentelemetry/auto-instrumentations-node` | 0.84.1 | library | HTTP, pg, and other auto-instrumentation |
| `@opentelemetry/exporter-trace-otlp-http` | 0.302.0 | library | OTLP HTTP trace export |
| Jaeger (`local-stack`) | 1.76.0 | runtime service | Receives spans on port 4318 |

No component depends on this package yet. Steps 2 to 7 add consumers.
