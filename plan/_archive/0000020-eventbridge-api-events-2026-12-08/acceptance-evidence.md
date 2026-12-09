---
title: "Acceptance Evidence - 0000020-eventbridge-api-events"
summary: "Checks, security, and execution evidence for the EventBridge events PR."
---
# Acceptance Evidence - 0000020-eventbridge-api-events

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. `@aws-sdk/client-eventbridge` is on no avoid list. `api-events` follows the `ajv` exception in ADR-0006 and `src/api-events/docs/quirks.md` |
| `npm audit` | 0 vulnerabilities |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 54 passed, 0 failed (3 in `api-events`, 51 in `core-api`) |
| System API tests (`npm run test:system`) | 38 passed, 0 failed |
| Clean clone of `HEAD` | All five steps exit 0 |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. `tsx` runs the TypeScript, and the type check covers it |

Self-correct cycles in P3: 2, both in the verification script. P2 reworks: 1, for REQ-003 (see Rework below).

## Requirement coverage

| Requirement | Unit tests | System tests | Every criterion covered |
|-------------|-----------|--------------|------------------------|
| REQ-001 event schemas | `src/api-events/tests/unit/test-req-001-event-schemas.test.ts`, 3 | each `Detail` in `req-201-system-event-flow.spec.ts` | yes |
| REQ-002 event emission | `test-req-002-event-emission.test.ts`, 3 | `req-201-system-event-flow.spec.ts` AC-1 | yes |
| REQ-003 EventBridge publisher | `test-req-003-eventbridge-publisher.test.ts`, 4, including the close test | `req-201-system-event-flow.spec.ts` AC-2 | yes |
| REQ-004 publisher settings | `test-req-004-publisher-settings.test.ts`, 3 | the Playwright config starts with `eventbridge` | yes |
| REQ-005 system event flow | none | `req-201-system-event-flow.spec.ts`, 2, and `nfr-201-event-delay.spec.ts`, 1 | yes |
| REQ-006 Mac bus check | none | none. `docs/mac-run-guide.md` holds the steps | AC-1 is not-verifiable here. AC-2 passed the diff scan |

## Rework

- REQ-003: the improvement reviewer found that `close()` let Node exit before the final drain during an outage. The close deadline timer now holds the process (`src/core-api/src/events/outbox.ts`, commit e15e5b7). A child-process test pins it.

## Security

No critical or high finding is open. See `plan/current/security-report.md`.

| ID | Severity | Finding | Status |
|----|----------|---------|--------|
| S-001 | medium | A long outage drops events after 5 tries, and a crash loses the outbox | accepted, backlog 0000037 |
| S-002 | low | `EVENTBRIDGE_ENDPOINT` accepts plain `http:` for any host | accepted |
| S-003 | low | Customer events carry fake personal data to the bus | accepted |
| S-004 | low | Dummy `test` keys in `src/core-api/playwright.config.ts` | mitigated |
| S-005 | low | The SDK adds 24 packages | mitigated |

## Execution evidence

See `plan/current/verification-report.md`.

- The agent ran `core-api` with the `eventbridge` publisher against the local fake. 15 writes gave 12 entries across all 11 types. The 3 refused writes gave none.
- Every recorded `Detail` passed `validateEvent`. Each entry had `Source` `core-api` and the test bus name.
- With 2 forced bus failures, an order returned 201 in 1.4 ms. Its event then arrived.
- Bad settings exited 1 with a line that names the variable. An unset publisher started as `none`.
- The server log held no customer name or email.
- Create p95 was 2.50 ms, against a limit of 100 ms. Write-to-arrival p95 was 3.00 ms, against a limit of 2000 ms.
- Not-verifiable: REQ-006 AC-1. The session has no AWS account. The human runs the EventBridge bus check in `docs/mac-run-guide.md` on the Mac.

## Search evidence

No check reported a missing program.

## Docs edit pass

- Changed docs: 22 files under `docs/`, `src/api-events/docs/`, and `src/core-api/docs/`.
- Cycles: 3. Cycles 1 and 2 fixed wording and three claims that disagreed with the code. Cycle 3 found nothing.
- Final `prose-check.mjs` exit code: 0. Final `docs-check.mjs ship` exit code: 0.
- Commits b2f9bca and 0bcb1f6.
