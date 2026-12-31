---
title: "Acceptance Evidence - 0000065-endpoint-control"
summary: "Checks, security, and execution evidence for the endpoint control PR."
---
# Acceptance Evidence - 0000065-endpoint-control

## Checks

| Check | Result |
|-------|--------|
| Libraries | The run adds none |
| Lint and type check | Exit 0 |
| Unit tests | 1,562 passed, 0 failed |
| System tests | 124 passed, 0 failed |
| Clean clone of `HEAD` | Exit 0 |
| Archetype gates | This repo has none |
| Docs edit pass | 14 files, 3 cycles, `prose-check.mjs` exit 0 |
| Baseline | 1,523 unit and 108 system tests passed before this run |

Self-correct cycles in P3: 1. The agent put the partner id in the lock key.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-2401 change | `test-req-2401-endpoint-control.test.ts`, `req-2401-endpoint-control.spec.ts` | yes |
| REQ-2402 rotate | `test-req-2401-endpoint-control.test.ts`, `req-2401-endpoint-control.spec.ts` | yes |
| REQ-2403 turn on | `test-req-2401-endpoint-control.test.ts`, `req-2401-endpoint-control.spec.ts` | yes |
| REQ-2404 portal page | `req-2404-control-page.spec.ts` | yes |
| REQ-2405 no lost event | `req-2405-no-lost-event.spec.ts` | yes |

## Security

- Overall risk: low. No critical or high finding. The reviews found two medium and four low issues, and the agent fixed all six.
- S-001 has a limit: the endpoint lock covers one portal process.
- No second reviewer checked the fixes.

## Execution evidence

- A partner moved an endpoint to a new URL with new auth. The next delivery went there with the new header.
- After a rotation, each delivery held two signatures.
- On the page, one click turned a disabled endpoint on, and the next event arrived.

## Not verified

- When Svix turns an endpoint off by itself.
- No check used macOS or AWS.
