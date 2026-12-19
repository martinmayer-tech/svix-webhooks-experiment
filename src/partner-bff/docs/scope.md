# partner-bff: scope

## In scope

- The BFF service, its OpenAPI contract, and its docs.
- Unit tests, and the receiver system tests that read events through the BFF.
- The Mac guide steps.
- Tracing through the `tracing` package, with trace ids on request log lines.

## Out of scope

- The partner site and user sign-in, which roadmap row 0000041 adds.
- Metrics and log export to CloudWatch.
- Caching or keeping events.
- Rate limiting.

## Deferred

Nothing.
