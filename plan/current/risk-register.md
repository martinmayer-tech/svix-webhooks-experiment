---
title: "Risk Register - Test-and-fix round 4"
summary: "Risks specific to the round 4 fixes in core-api, the dispatcher, the portal, the site, the BFF, and the receiver."
status: "active"
version: "0.13.0"
---
# Risk Register - Test-and-fix round 4

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Version:** 0.13.0
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | operational | With no SDK retries, a brief Svix fault delays a delivery by one SQS visibility timeout | medium | low | Each message keeps its idempotency key, so a redelivery never sends twice (ADR-0014). ADR-0038 records the trade | accepted |
| R-002 | operational | A portal write that meets a brief Svix fault returns 502 where a retry might have passed | medium | low | The partner sees 502 and can repeat the call. The portal undo rule still holds (ADR-0036) | accepted |
| R-003 | technical | A client sends JSON with `charset=utf8` or a quoted charset and now gets 400 | low | low | The parser accepts both spellings in any case and strips quotes. REQ-1401 AC-1 checks `utf8` | open |
| R-004 | operational | A launcher passes `PORT=0` or an empty `PORT` and expects a random port | low | medium | An empty value takes the default 3000. The `core-api` system spec that sets `PORT` 0 stops on the key check first | open |
| R-005 | technical | The early 404 hook runs before the key check and lets an unknown `/api/v1/` path skip 401 | low | medium | The hook comes after the key hook. REQ-1401 AC-2 checks 401 for an unknown path with no key | open |
| R-006 | technical | The dispatcher 404 hook ends the request before the tracing plugin starts its span | low | low | The hook sits in the routes scope after `tracingPlugin`. The REQ-1204 span test still runs in U2 | open |
| R-007 | technical | A client error handler writes to a broken socket and throws, so the process ends | low | medium | The handler checks `socket.writable` and the error code, and destroys the socket. REQ-1405 AC-3 checks it | open |
| R-008 | security | A raw error reply echoes part of the malformed request | low | medium | The body is fixed text. REQ-1405 AC-1 asserts that no reply holds the request line or header bytes | open |
| R-009 | technical | The page harness differs from a browser, so a passing unit test hides a real page fault | medium | low | The site system specs for REQ-602 to REQ-604 still run in a browser at P3 | open |
| R-010 | technical | An existing test expects the old SDK retry count, PORT rule, or error state | high | low | The execution plan's Test impact table lists each match and the unit that updates it | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | Svix SDK 2.11.2 sends one try when `numRetries` is 0 | medium | A hung call still takes 15 s, and U2 and U3 add an `AbortSignal` limit per call | open |
| A-002 | SQS redelivery replaces the SDK retries in the dispatcher | medium | A brief Svix fault delays a delivery by one visibility timeout | open |
| A-003 | Node hands every malformed raw request to the Fastify `clientErrorHandler` | medium | A fault class still gets the Node default, and round 5 finds it | open |
| A-004 | No test in the suites starts `core-api` with `PORT` 0 and reaches the listen step | medium | A test fails at start, and U1 gives it a real port | open |
