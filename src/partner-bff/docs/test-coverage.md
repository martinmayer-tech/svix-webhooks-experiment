# partner-bff: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| Scaffold | 1 | none |
| REQ-501 settings and health | 14 | Covered by the REQ-506 tests in `partner-receiver` |
| REQ-505 BFF views | 56 | Covered by the REQ-506 tests in `partner-receiver` |
| REQ-803 partner services: the BFF span and `traceparent` to the receiver | 4 | Covered by the `tracing` REQ-805 spec |
| REQ-1104 receiver and BFF ids: the cursor rule, the receiver 400 map, and the 128-character read id | 12 | none |
| REQ-1204 framework error envelopes: the BFF part | 11 | none |
| REQ-1304 BFF settings and summary | 7 | none |
| REQ-1405 raw HTTP errors: the BFF part | 9 | none |
| REQ-1502 bounded queue and stop: the BFF stop | 7 | none |
| REQ-1503 same errors everywhere: the BFF part | 8 | none |
| REQ-1504 settings that can work: the BFF part | 26 | none |
| REQ-1604 BFF limit | 2 | none |
| REQ-2503 trusted proxy | 6 | none |
| REQ-1701 BFF sign-in token | 9 | Covered by the REQ-1703 spec in `partner-site` |
| REQ-1702 host allowlist | 15 | Covered by the REQ-1703 spec in `partner-site`, with a real rebinding test |
| REQ-1801 start check: the BFF part | 2 | Covered by the REQ-1804 spec in `partner-site` |
| REQ-1803 outbound check: the BFF part | 2 | none |
| REQ-2107 quiet logs: the BFF part | 3 | none |

The total is 194 unit tests in 18 files. `tests/unit/support.ts` holds the test token, and `tests/unit/certificates.ts` makes a test certificate. The REQ-1604 file also checks the REQ-1601 setting. The REQ-501 tests sit in `tests/unit/test-req-505-bff-views.test.ts` under their own `describe` name. The component has no integration tests and no system tests of its own.

## Commands

- Unit tests: `npm test` at the repo root, or see [Run the unit tests](README.md#run-the-unit-tests).

## Criteria that other components cover

- `partner-receiver` system tests start the BFF against the `bearer` receiver. They check the list, the BFF list p95, and the secret scan of the BFF log.
- The Mac check in `docs/mac-run-guide.md` reads a Svix delivery back through the BFF.
