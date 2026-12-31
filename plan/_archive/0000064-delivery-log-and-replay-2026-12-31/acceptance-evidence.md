---
title: "Acceptance Evidence - 0000064-delivery-log-and-replay"
summary: "Checks, security, and execution evidence for the delivery log PR."
---
# Acceptance Evidence - 0000064-delivery-log-and-replay

## Checks

| Check | Result |
|-------|--------|
| Libraries | The run adds none |
| Lint and type check | Exit 0 |
| Unit tests | 1523 passed, 0 failed |
| System tests | 108 passed, 0 failed |
| Clean clone of `HEAD` | Exit 0 |
| Pack suite | 380 passed, 0 failed, 7 skipped |
| Baseline | 1,476 unit and 99 system tests passed before this run |

Self-correct cycles in P3: 1. The fresh review led to five fixes.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-2301 delivery log | `test-req-2301-delivery-log.test.ts`, `req-2301-delivery-log.spec.ts` | yes |
| REQ-2302 retry | `test-req-2302-send-again.test.ts`, `req-2301-delivery-log.spec.ts` | yes |
| REQ-2303 replay | `test-req-2302-send-again.test.ts`, `req-2301-delivery-log.spec.ts` | yes |
| REQ-2304 test event | `test-req-2304-examples.test.ts`, `test-req-2302-send-again.test.ts` | yes |
| REQ-2305 portal page | `req-2301-delivery-log.spec.ts` | yes |
| REQ-2306 self repair | `req-2306-self-repair.spec.ts` | yes |

## Security

- Overall risk: low. A fresh reviewer found one high, two medium, and three low issues.
- Fixed: S-001 to S-005. Accepted: S-006, a failed replay that still counts for a minute.
- No second reviewer checked the fixes.

## Execution evidence

- On the page, a partner found a failed delivery, retried it, and sent a test event, on real Svix.

## Not verified

- No check used macOS or AWS.
