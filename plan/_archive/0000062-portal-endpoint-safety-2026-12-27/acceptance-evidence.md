---
title: "Acceptance Evidence - 0000062-portal-endpoint-safety"
summary: "Checks, security, and execution evidence for the portal endpoint safety PR."
---
# Acceptance Evidence - 0000062-portal-endpoint-safety

## Checks

| Check | Result |
|-------|--------|
| Libraries | The run adds none |
| Lint and type check | Exit 0 |
| Unit tests | 1,426 passed, 0 failed |
| System tests | 97 passed, 0 failed |
| Clean clone of `HEAD` | Exit 0 |
| Baseline | 1,342 unit and 95 system tests passed before this run |

Self-correct cycles in P3: 1. The fresh review led to six fixes.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-2101 public hosts | `test-req-2101-public-hosts.test.ts` | yes |
| REQ-2102 clean input | `test-req-2102-clean-input.test.ts` | yes |
| REQ-2103 safe reissue | `test-req-2103-safe-reissue.test.ts`, `req-2103-tokens-and-views.spec.ts` | yes |
| REQ-2104 disabled mark | `test-req-2104-disabled-mark.test.ts`, `req-2103-tokens-and-views.spec.ts` | yes |
| REQ-2105 bounded undo | `test-req-2105-bounded-undo.test.ts` | yes |
| REQ-2106 safe replies | `test-req-2106-safe-replies.test.ts` | yes |
| REQ-2107 quiet logs | `test-req-2107-quiet-logs.test.ts` in three components | yes |

## Security

- Overall risk: low. A fresh reviewer found one medium, six low, and three informational issues.
- Fixed: S-001, S-004, S-005, S-006, S-007, S-008. Accepted with the limit stated: S-002, S-003, S-009, S-010.
- No second reviewer checked the fixes.

## Execution evidence

- A reissue on real Svix left only the next token working.
- Chromium showed the mark for an endpoint that Svix had disabled.

## Not verified

- No check used public DNS, macOS, or AWS.
