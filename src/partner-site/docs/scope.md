# partner-site: scope

## In scope

- The site service, its page and script, its OpenAPI contract, and its docs.
- Unit tests for the server, and Playwright system tests against a real receiver and BFF.
- The Mac guide steps.
- Tracing through the `tracing` package, with trace ids on request log lines.

## Out of scope

- Named users, passwords, and single sign-on (ADR-0046).
- Live updates with no reload. The refresh control covers the need.
- The full flow from `core-api` through Svix to the page, which roadmap row 9 builds.
- Metrics and log export to CloudWatch.
- Any database or browser storage.
- Any browser besides Chromium in CI. The Mac guide covers Safari and Chrome.

## Deferred

Nothing.
