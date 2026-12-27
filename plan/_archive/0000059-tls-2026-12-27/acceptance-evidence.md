---
title: "Acceptance Evidence - 0000059-tls"
summary: "Checks, security, and execution evidence for the TLS PR."
---
# Acceptance Evidence - 0000059-tls

## Checks

| Check | Result |
|-------|--------|
| `npm audit --omit=dev` | 0 vulnerabilities. The run adds no library |
| Lint and type check | Exit 0 |
| Unit tests | 1,318 passed, 0 failed |
| System tests | 93 passed, 0 failed |
| Clean clone of `HEAD` | Exit 0 |
| Baseline | 1,287 unit and 91 system tests passed before this run |

Self-correct cycles in P3: 0. The agent fixed the review findings in P2.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-1801 start check | `tests/unit/test-req-1801-start-check.test.ts` in each service | yes |
| REQ-1802 HTTPS service | `src/core-api/tests/unit/test-req-1802-https-service.test.ts` | yes |
| REQ-1803 outbound check | `tests/unit/test-req-1803-outbound-check.test.ts` in five services | yes |
| REQ-1804 TLS flow | `src/partner-site/tests/system/req-1804-tls-flow.spec.ts` | yes |

## Security

- Overall risk: low after the fixes. The review found no critical or high finding.
- S-001 (medium, fixed): a redirect from Svix could send an event or a partner secret in clear text.
- S-002 and S-003 (low, fixed): the AWS URLs, and an early `SIGHUP`.
- S-004, S-005, and S-006 (accepted): the second address of `localhost`, the CPU cost of a handshake, and the terminal hangup.

## Execution evidence

- A Svix server in Docker delivered to `https://host.docker.internal:3300` and verified the certificate.
- A receiver on `0.0.0.0` with no certificate did not start.
- In Chromium, a signed delivery reached the page with `https` on each call.

## Not verified

- No check ran on macOS, in Safari, or against AWS.
- No check ran with a certificate from a public authority.
