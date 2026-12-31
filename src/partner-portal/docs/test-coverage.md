# partner-portal: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| Scaffold | 1 | none |
| REQ-401 settings and health | 34 | none |
| REQ-402 partner onboarding | 30 | Covered by the REQ-406 tests |
| REQ-403 partner auth | 22 | Covered by the REQ-406 tests |
| REQ-404 endpoint registration | 72 | Covered by the REQ-406 tests |
| REQ-405 portal page | 4 | 3 browser tests |
| REQ-406 system portal flow | none | 3 API tests |
| NFR-001 registration latency | none | Covered by the REQ-406 tests |
| REQ-407 Mac portal check | 8 | none |
| REQ-803 partner services: the portal spans | 4 | Covered by the `tracing` REQ-805 spec |
| REQ-1103 portal URL check | 21 | none |
| REQ-1203 portal input limits | 86 | none |
| REQ-1204 framework error envelopes: the portal part | 13 | none |
| REQ-1302 portal and Svix consistency | 37 | none |
| REQ-1402 bounded Svix calls: the portal part | 4 | none |
| REQ-1502 bounded queue and stop: the portal stop | 8 | none |
| REQ-1503 same errors everywhere: the portal part | 15 | none |
| REQ-1504 settings that can work: the portal part | 37 | none |
| REQ-1505 portal request bodies | 10 | none |
| REQ-1506 portal lost replies | 36 | none |
| REQ-1603 portal limits | 6 | none |
| REQ-2503 trusted proxy | 6 | none |
| REQ-1801 start check: the portal part | 2 | none |
| REQ-1803 outbound check: the portal part | 2 | none |
| REQ-2101 public hosts | 26 | none |
| REQ-2102 clean input | 19 | none |
| REQ-2103 safe reissue | 8 | 1 API test |
| REQ-2104 disabled mark | 2 | 1 browser test |
| REQ-2105 bounded undo | 1 | none |
| REQ-2106 safe replies | 4 | Covered by the REQ-405 tests |
| REQ-2107 quiet logs: the portal part | 4 | none |
| REQ-2301 delivery log | 17 | 2 API tests and 1 latency test |
| REQ-2302 retry | 3 | 2 API tests, one with the log test |
| REQ-2303 replay | 14 | 1 API test |
| REQ-2304 test event | 2 | 1 API test |
| REQ-2305 portal page | none | 2 browser tests |
| REQ-2401 change an endpoint | 30, one with another partner on all three routes | 2 API tests |
| REQ-2402 rotate the secret | 3 | 1 API test |
| REQ-2403 turn on | 6 | 4 API tests |
| REQ-2404 endpoint control on the page | none | 8 browser tests |
| REQ-2801 developer page | 17 | none |
| REQ-2802 samples | 57, with the same cases for each language | none |
| REQ-2803 first webhook | none | 5 browser tests and 1 API test |

The total is 671 unit tests in 35 files, and 37 system tests in 7 files. Nineteen of the system tests drive Chromium. `tests/unit/fake-dns.ts` gives each name one public address, so no unit test needs a DNS server. Some unit tests run in loops, so a grep for `it(` finds fewer. The component has no integration tests.

## Latency

The registration test makes 20 registrations in turn against the local Svix server. The p95 time was 11 ms locally. The target is under 500 ms.

## Commands

- Unit tests: `npm test` at the repo root, or see [Run the unit tests](README.md#run-the-unit-tests).
- System tests: see [Run the system tests](README.md#run-the-system-tests). They need a real Svix server with a loopback allowlist.

## Criteria that other components cover

- The Mac check in `docs/mac-run-guide.md` covers a delivery from the Compose Svix server to a receiver on the Mac. CI can't cover it.
