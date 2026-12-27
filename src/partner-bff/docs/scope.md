# partner-bff: scope

## In scope

- The BFF service, its OpenAPI contract, and its docs.
- Unit tests, and the receiver system tests that read events through the BFF.
- The Mac guide steps.
- Tracing through the `tracing` package, with trace ids on request log lines.

## Out of scope

- The partner site, which `partner-site` owns.
- Named users, passwords, and single sign-on (ADR-0046).
- Metrics and log export to CloudWatch.
- Caching or keeping events.

## Deferred

Nothing.
