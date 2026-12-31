# partner-portal: scope

## In scope

- The portal service, its OpenAPI contract, and its web page.
- The developer page and the sample receivers for Node, Python, PHP, and Java.
- System and browser tests against a real Svix server, with a local receiver.
- The CI change that runs Svix on the host network, and the Mac guide steps.
- Tracing through the `tracing` package, with trace ids on request log lines.

## Out of scope

- The receiver, BFF, and site, which roadmap row 6 adds.
- Metrics and log export to CloudWatch.
- A client library for partners. Svix publishes libraries that check its signatures.
- Partner self sign-up, passwords, and single sign-on.

## Deferred

Nothing.
