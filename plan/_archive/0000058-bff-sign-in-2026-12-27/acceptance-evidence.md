---
title: "Acceptance Evidence - 0000058-bff-sign-in"
summary: "Checks, security, and execution evidence for the BFF sign-in PR."
---
# Acceptance Evidence - 0000058-bff-sign-in

## Checks

| Check | Result |
|-------|--------|
| `npm audit --omit=dev` | 0 vulnerabilities. The run adds no library |
| Lint and type check | Exit 0 |
| Unit tests | 1,287 passed, 0 failed |
| System tests | 91 passed, 0 failed |
| Clean clone of `HEAD` | Exit 0 |
| Baseline | 1,260 unit and 82 system tests passed before this run |

Self-correct cycles in P3: 0. The agent fixed the review findings in P2.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-1701 BFF token | `src/partner-bff/tests/unit/test-req-1701-bff-token.test.ts` | yes |
| REQ-1702 host allowlist | `src/partner-bff/tests/unit/test-req-1702-host-allowlist.test.ts` | yes |
| REQ-1703 site sign-in | `src/partner-site/tests/system/req-1703-site-sign-in.spec.ts` | yes |

The REQ-1602, REQ-1603, and REQ-1605 tests also cover the rule that only a sent credential counts.

## Security

- Overall risk: low after the fixes. The review found no critical or high finding.
- S-001 (medium, fixed): a web page on any site could lock a user out with 20 requests that hold no token.
- S-003, S-004, and S-005 (low, fixed): the preflight order, the filter after a sign-out, and a repeated `Host`.
- S-002 (low, accepted): the same page can still use up the 600 requests a minute. Backlog 0000042 holds it.

## Execution evidence

- 30 wrong tokens gave 20 replies of 401 and 10 of 429.
- `evil.example` gave 421, two `Host` headers gave 400, and a listed name gave 200.
- In Chromium, a page that moved its own name to `127.0.0.1` read nothing.
- The page loaded within the 1 s target, with a p95 of 130 ms.

## Not verified

- No check ran on macOS, in Safari, or against AWS.
