# platform-telemetry: Quirks

Last updated: 0000002-platform-skeleton

- **Node types arrive as a transitive package.** The chart approves no `@types/node`. The OpenTelemetry auto-instrumentations depend on `@types/pg` and `@types/connect`, and these depend on `@types/node`. npm hoists it to the root, so `tsc` finds it. If a future upgrade drops that chain, type check fails. Then the step must ask for `@types/node` as an approved dependency.
- **The SDK keeps its global provider after shutdown.** OpenTelemetry keeps the global tracer provider set after `shutdown`. Tests call `trace.disable()` after each tracing test.
- **NodeSDK takes no service version.** The SDK option set holds `serviceName` only, and a resource would need `@opentelemetry/resources`, which the chart does not list. Spans carry the service name only. Log records carry the version.
- **SDK shutdown rejects on a failed export.** `NodeSDK.shutdown()` rejects when its last export fails, such as when no collector listens. `startTracing` catches that error and hands it to `onShutdownError`, so `shutdown()` never rejects.
