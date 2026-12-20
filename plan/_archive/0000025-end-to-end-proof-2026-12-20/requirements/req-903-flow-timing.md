---
title: "Requirement: REQ-903 - Flow timing"
summary: "The full-flow spec measures 20 writes from the core-api reply to the event in four BFF reads, scans every page, reply, and log for the run's secrets, and fails loudly when it cannot run."
status: "active"
version: "0.9.0"
---
# Requirement: REQ-903 - Flow timing

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000025-end-to-end-proof
**Source:** US-003
**Priority:** must-have

## User Story

As a product owner, I see the time from a write to a stored event, so that I can demo the proof.

## Functional Requirements

- The checks sit in a `REQ-903` describe block in `src/end-to-end/tests/system/req-901-full-flow.spec.ts`. They run after the REQ-901 checks on the same stack, so the suite starts the full stack only twice.
- The flow time of one write runs from the end of its `core-api` reply to the first BFF read that lists its event id. The spec takes one sample per BFF per write.
- The spec makes 20 sequential product creates. It polls all four BFFs every 50 ms until each lists the event, with a 30 s limit per write.
- The spec logs the p95 and the largest sample per BFF, so the CI log shows the figure for a demo.
- The secret list holds the `core-api` key, the portal operator token, the partner token, the Svix token, and the Svix signing key. It also holds the four signing secrets, each with and without its `whsec_` prefix. It holds the four read tokens and the Bearer, API key, and Basic auth values. The Basic values are the password and the encoded header credentials.
- The scan covers the text of every portal and site page the spec loaded, every BFF reply body, and the memory log of every process. A secret in any of them fails the run and names the source, never the value.
- The `end-to-end` suite runs within 3 minutes in CI. The CI log shows the Playwright run time.

## Acceptance Criteria

- [ ] AC-1: Flow time p95 under 5 s
  - Given the stack and the four endpoints after the REQ-901 checks
  - When the client makes 20 sequential product creates
  - Then the p95 of the 80 flow time samples is under 5 s
  - And the p95 for each BFF on its own is under 5 s
- [ ] AC-2: No secret in a page, reply, or log
  - Given every page text, BFF reply body, and process log from the REQ-901 checks and AC-1
  - When the spec scans them for each value in the secret list
  - Then no source holds a secret, and a failure names the source but not the value
- [ ] AC-3: No silent pass, and the run time holds
  - Given the `end-to-end` workspace
  - When `npm run test:system` runs with `SVIX_SERVER_URL` unset
  - Then the config throws an error that names the variable before any test runs, and the run exits non-zero
  - But with both Svix variables set in CI, the Playwright run ends within 3 minutes

## Dependencies

- REQ-901 for the stack, the support, and the endpoints.
- The local Svix server delivery time from REQ-506 (assumption A-002 in the risk register).
