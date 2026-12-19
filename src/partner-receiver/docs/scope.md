# partner-receiver: scope

## In scope

- The receiver service, its OpenAPI contract, and its docs.
- Unit tests, and system tests against a real Svix server through endpoints the portal registers.
- The Mac guide steps.
- Tracing through the `tracing` package, with trace ids on request log lines.

## Out of scope

- The partner site, which roadmap row 0000041 adds.
- Metrics and log export to CloudWatch.
- Events kept across a restart, or any store beyond memory.
- Rate limiting.

## Deferred

Nothing.
