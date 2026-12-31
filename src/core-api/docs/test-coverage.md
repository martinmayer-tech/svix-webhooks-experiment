# core-api: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

## Feature 0000019: catalogue and orders

| Requirement | Unit tests (Vitest) | System API tests (Playwright) |
|-------------|---------------------|-------------------------------|
| REQ-001 products CRUD | 4 | 4 |
| REQ-002 list pagination | 3 | 3 |
| REQ-003 validation errors | 4 | 2 |
| REQ-004 API key auth | 4 | 3 |
| REQ-005 contract parity | 3 | 2 |
| NFR-001 latency | none | 1 |
| NFR-002 auth on every route | none | 1 |
| Categories CRUD | 3 | 2 |
| Product category link | 3 | 3 |
| Customers CRUD | 3 | 3 |
| Order create and read | 3 | 3 |
| Order status machine | 3 | 3 |
| Referential integrity | 3 | 3 |
| Contract and auth coverage for the new routes | 3 | 1, plus the NFR-002 sweep |
| Order create latency | 1 | 1 |
| No customer data in the logs | 1 | none |

## Feature 0000020: EventBridge events

| Requirement | Unit tests (Vitest) | System API tests (Playwright) |
|-------------|---------------------|-------------------------------|
| REQ-002 event emission | 3 | Covered by the REQ-005 tests |
| REQ-003 EventBridge publisher | 4 | Covered by the REQ-005 tests |
| REQ-004 publisher settings | 4 | none |
| REQ-005 system event flow | none | 2 |
| NFR-001 and NFR-002 order latency and event delay | none | 1 |

## Feature 0000024: ADOT tracing

| Requirement | Unit tests (Vitest) | System API tests (Playwright) |
|-------------|---------------------|-------------------------------|
| REQ-802 event trace: the publish span, `TraceHeader`, and the fake | 6 | Covered by the `tracing` REQ-805 spec |

## Feature 0000047: test round 1

| Requirement | Unit tests (Vitest) | System API tests (Playwright) |
|-------------|---------------------|-------------------------------|
| REQ-1101 core-api request edges | 16 | 3 |
| REQ-1102 core-api outbox size | 3 | none |

## Feature 0000048: test round 2

| Requirement | Unit tests (Vitest) | System API tests (Playwright) |
|-------------|---------------------|-------------------------------|
| REQ-1201 core-api page numbers | 10 | none |
| REQ-1202 core-api oversized event | 4 | none |

## Feature 0000049: test round 3

| Requirement | Unit tests (Vitest) | System API tests (Playwright) |
|-------------|---------------------|-------------------------------|
| REQ-1301 core-api event outbox | 6 | none |

## Feature 0000050: test round 4

| Requirement | Unit tests (Vitest) | System API tests (Playwright) |
|-------------|---------------------|-------------------------------|
| REQ-1401 core-api input and settings | 13 | none |

## Feature 0000051: test round 5

| Requirement | Unit tests (Vitest) | System API tests (Playwright) |
|-------------|---------------------|-------------------------------|
| REQ-1501 strict UUID ids | 5 | none |
| REQ-1502 bounded queue and stop: the core-api stop | 9 | none |
| REQ-1503 same errors everywhere: the core-api part | 13 | none |
| REQ-1504 settings that can work: the publisher message | 2 | none |
| REQ-1601 limiter | 20 | none |
| REQ-1602 core api limits | 5 | 1 |
| REQ-2503 trusted proxy | 7 | 2 in `service-images` |
| REQ-1801 start check: the API part | 2 | none |
| REQ-1802 HTTPS service, and the six `tls.ts` copies | 9 | none |
| REQ-1803 outbound check: the API part | 1 | none |
| REQ-1901 outbox file | 7 | none |
| REQ-1902 restart | 9 | 1 |
| REQ-1903 outage | 5 | none |

REQ-001 event schemas lives in `src/api-events/docs/test-coverage.md`. REQ-006 is a doc check in `docs/mac-run-guide.md` that no test covers.

## How to count

- A Vitest run gave each unit count. A grep for `test(` at the start of a line in `tests/system/*.spec.ts` gave each system count.
- `describe` blocks, helper files, and skipped tests add nothing. An `it.each` row runs more than once, so a grep for `it(` finds fewer unit tests.
- Vitest counts 240 unit tests in 42 files for `core-api`. The system suite holds 43 tests. `api-events` holds 16 more unit tests.

## Feature 0000063: partner data isolation

| Requirement | Unit tests (Vitest) | System API tests (Playwright) |
|-------------|---------------------|-------------------------------|
| REQ-2201 owned records | 8 | The `end-to-end` REQ-2206 spec |
| REQ-2202 partner keys | 10 | The `end-to-end` REQ-2206 spec |
| REQ-2203 key settings | 18 | none |

## Commands

- Unit tests: `npm test` at the repo root.
- System API tests: `npm run test:system` at the repo root. Playwright starts the fake EventBridge and the server with a new key for each run.

## Criteria that only unit tests cover

- REQ-002 AC-1: the system tests share one server, so the store is never empty.
- REQ-003 AC-3: a real server has no route that throws.
- REQ-005 AC-2: HTTP can't list the registered routes.
- Category list paging: the products pagination spec covers the shared page logic.
- Contract parity for the new routes: HTTP can't list the registered routes.
- Log privacy: the system tests can't read the server's log stream.
- REQ-003 retry, backoff, and drop: the system tests can't script a failing bus. The unit tests drive a fake client and a recording sleep.
- REQ-004 start-up settings: the unit tests call `loadPublisherSettings` and the app builder with no process exit.
- REQ-1101: the 2 MB body, the direct `lowercaseIds` check, and the 413 and 415 error map run in unit tests only. So do the router errors for a broken percent code and a path id over 100 characters.
- REQ-1102: the system fake accepts any size. The unit tests use a fake client that refuses a call over 262,144 counted bytes.
- REQ-1201: the unit tests send each refused form through `app.inject`, with GET and with HEAD. The system specs for paging still pass with plain digits.
- REQ-1202: the system fake accepts any size. The unit tests read the log stream and count the client calls.
- REQ-1301: the system tests can't stall a call past the close limit or script a partial failure. The unit tests drive a fake client and read the log stream.
- REQ-1401: the system tests send UTF-8 bodies only. The unit tests send foreign charsets and bad bytes, and start `src/server.ts` on a port that a test listener holds.
- REQ-1502 and REQ-1503: Playwright sends whole requests only. The unit tests open raw sockets on port 0 and close the app.
