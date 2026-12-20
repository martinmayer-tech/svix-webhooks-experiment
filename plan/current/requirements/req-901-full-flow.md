---
title: "Requirement: REQ-901 - Full flow"
summary: "One Playwright spec starts every service, registers four endpoints in the portal page, drives writes for all 11 event types, and reads them through four BFFs and the site."
status: "active"
version: "0.9.0"
---
# Requirement: REQ-901 - Full flow

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000025-end-to-end-proof
**Source:** US-001
**Priority:** must-have

## User Story

As a product owner, I see portal registration lead to every event in the site, so that I trust the chain.

## Functional Requirements

- The spec lives at `src/end-to-end/tests/system/req-901-full-flow.spec.ts`. `src/end-to-end/playwright.config.ts` runs it with one worker and no retries. `src/end-to-end/package.json` holds a `test:system` script.
- The config needs `SVIX_SERVER_URL` and `SVIX_JWT_SECRET`. A missing variable stops the run with an error that names it. The config makes each run secret once with `??=`, as the REQ-805 config does.
- `src/end-to-end/tests/system/support.ts` starts each process with `node --import tsx` and stops it by its own pid. It keeps each process's output in memory, and a failed start shows that output.
- Each child environment and the Chromium browser inherit only `PATH`, `HOME`, `TMPDIR`, `LANG`, and `TZ` from the runner. So no `AWS_`, `OTEL_`, `TRACE_`, or `E2E_` value or runner token reaches them. Each child then takes the dummy pair `AWS_ACCESS_KEY_ID=test` and `AWS_SECRET_ACCESS_KEY=test`. No child gets `OTEL_EXPORTER_OTLP_ENDPOINT`, so tracing stays off.
- The spec uses these ports: fake AWS 4040, `core-api` 3800, dispatcher 3801, portal 3802, receivers 3810 to 3813, BFFs 3820 to 3823, and site 3830. Receiver 3810 takes None, 3811 Bearer, 3812 API key, and 3813 Basic. BFF 382n reads receiver 381n. The site reads the Bearer BFF on 3821.
- Fake AWS is `src/webhook-dispatcher/tests/system/fake-aws.ts`. It runs in the test process on a free port. A front on 4040 forwards each call to it and records each `PutEvents` entry. `core-api` publishes through the front, and the dispatcher reads the queue through it. The records give the event id of each write.
- The portal runs with `PORTAL_ALLOW_HTTP=true`, so the page takes loopback `http` endpoint URLs.
- The spec creates one partner through the operator API. The partner signs in to the portal page with its token and registers four endpoints through the page form.
- The spec reads each endpoint's signing secret through the portal API. It then starts each receiver with that secret and its own auth values.
- Twelve `core-api` writes emit all 11 event types. The first ten run in this order: category create and update, product create and update, and customer create and update. Then come order create, order status change, product delete, and category delete. A second customer create and its delete come last, because ADR-0008 refuses to delete a customer that an order references.
- The spec waits on BFF state with a time limit, never on a fixed sleep.
- At the end the spec deletes the run's Svix application and stops every process it started.

## Acceptance Criteria

- [ ] AC-1: Four endpoints from the portal page
  - Given fake AWS, the local Svix server, and the twelve processes healthy on their ports
  - When the partner signs in to the portal page and registers one endpoint for each of None, Bearer, API key, and Basic
  - Then the page lists four endpoints, and the portal API returns each with its auth type
  - And each receiver starts with its endpoint's signing secret and answers its health check
- [ ] AC-2: Every type at every receiver
  - Given the four endpoints from AC-1
  - When a `core-api` client makes the twelve writes
  - Then each of the four BFFs lists 12 events within 30 s, with at least one of each of the 11 types
  - And each listed event id matches the event id that `core-api` published for that write
- [ ] AC-3: The site shows the chain
  - Given the Bearer BFF after AC-2
  - When Chromium loads the site page and opens the `order.created` row
  - Then the page shows 12 rows that cover all 11 types
  - And the detail shows the order id, the customer id, the status, the lines, and the total that `core-api` returned

## Dependencies

- REQ-405 for the portal page, REQ-506 for the receiver and BFF, and REQ-605 for the site.
- ADR-0011 and ADR-0013 for fake AWS. ADR-0015 and ADR-0019 for the local Svix server.
- ADR-0020 for one receiver and BFF per partner. ADR-0029 for the test-only workspace.
