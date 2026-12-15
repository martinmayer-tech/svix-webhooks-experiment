# partner-site: scope

## In scope

- The site service, its page and script, its OpenAPI contract, and its docs.
- Unit tests for the server, and Playwright system tests against a real receiver and BFF.
- The Mac guide steps.

## Out of scope

- User sign-in on the site or the BFF (ADR-0023).
- Live updates with no reload. The refresh control covers the need.
- The full flow from `core-api` through Svix to the page, which roadmap row 9 builds.
- Tracing, which roadmap row 8 adds.
- Any database or browser storage.
- Any browser besides Chromium in CI. The Mac guide covers Safari and Chrome.

## Deferred

Nothing.
