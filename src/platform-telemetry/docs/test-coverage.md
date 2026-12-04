# platform-telemetry: Test coverage

Last updated: 0000002-platform-skeleton

| Test file | Requirement | Covers |
|-----------|-------------|--------|
| `tests/logger.test.ts` | REQ-004 AC-1 | JSON line fields, level filter, level resolution |
| `tests/tracing.test.ts` | REQ-004 AC-2, AC-3 | Endpoint defaults and overrides, disabled flag, span recording, shutdown with no collector |

Integration with a live Jaeger lands in step 7.
