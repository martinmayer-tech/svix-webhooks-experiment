# partner-portal: scope

## In scope

- The portal service, its OpenAPI contract, and its web page.
- System and browser tests against a real Svix server, with a local receiver.
- The CI change that runs Svix on the host network, and the Mac guide steps.
- Tracing through the `tracing` package, with trace ids on request log lines.

## Out of scope

- The receiver, BFF, and site, which roadmap row 6 adds.
- Metrics and log export to CloudWatch.
- Partner self sign-up, passwords, and single sign-on.
- Rate limiting.

## Deferred

Nothing.
