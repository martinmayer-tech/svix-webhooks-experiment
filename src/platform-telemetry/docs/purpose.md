# platform-telemetry: Purpose

Last updated: 0000002-platform-skeleton

`platform-telemetry` gives every Node service one JSON logger and one tracing bootstrap. A service calls `createLogger` and `startTracing` at start. Logs go to stdout as JSON lines. Spans go to Jaeger over OTLP HTTP.

It holds no business logic and no data. It does not put trace ids into log lines. Step 7 of initiative 0000001 adds that.
