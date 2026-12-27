---
title: "Acceptance Evidence - 0000057-rate-limits"
summary: "Checks, security, and execution evidence for the rate limits PR."
---
# Acceptance Evidence - 0000057-rate-limits

## Checks

| Check | Result |
|-------|--------|
| `npm audit --omit=dev` | 0 vulnerabilities. The run adds no library |
| Lint and type check | Exit 0 |
| Unit tests | 1,260 passed, 0 failed |
| System tests | 82 passed, 0 failed |
| Clean clone of `HEAD` | Exit 0. The first full run failed 25 `core-api` specs on the new failure limit, and the test config now raises it |
| Baseline | 1,233 unit and 81 system tests passed before this run |

Self-correct cycles in P3: 1, for review finding S-001.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-1601 limiter | `src/core-api/tests/unit/test-req-1601-limiter.test.ts` and the setting test in the REQ-1604 file | yes |
| REQ-1602 core-api limits | `src/core-api/tests/unit/test-req-1602-core-api-limits.test.ts`, `src/core-api/tests/system/req-1602-rate-limit.spec.ts` | yes |
| REQ-1603 portal limits | `src/partner-portal/tests/unit/test-req-1603-portal-limits.test.ts` | yes |
| REQ-1604 BFF limit | `src/partner-bff/tests/unit/test-req-1604-bff-limits.test.ts` | yes |
| REQ-1605 receiver limit | `src/partner-receiver/tests/unit/test-req-1605-receiver-limits.test.ts` | yes |

## Security

- Overall risk: low. No critical, high, or medium finding.
- S-001 (low, fixed in P3): a page script could not read `Retry-After` from the BFF.
- S-002 and S-003 (info) stay as accepted limits of the 10,000-caller store.

## Execution evidence

- 620 BFF reads gave 600 replies of 200 and 20 of 429.
- 40 fake portal tokens gave 20 replies of 401 and 20 of 429, against a real Svix server.
- 25 wrong receiver read tokens gave 20 replies of 401 and 5 of 429. A delivery from that address still reached the signature check.
- Four services each refused a bad limit setting with exit 1.

## Not verified

- No check ran on macOS or against AWS.
