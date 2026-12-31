# partner-receiver: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| Scaffold | 1 | none |
| REQ-501 settings and health | 33 | Covered by the REQ-506 tests |
| REQ-502 verified receipt | 24 | Covered by the REQ-506 tests |
| REQ-503 repeat and schema checks | 14 | Covered by the REQ-506 tests |
| REQ-504 event read API | 27 | Covered by the REQ-506 tests |
| REQ-506 system receiver flow | none | 5 tests |
| REQ-507 Mac receiver check | 13 | none |
| REQ-803 partner services: the receiver span and its event attributes | 6 | Covered by the `tracing` REQ-805 spec |
| REQ-1104 receiver and BFF ids: the `svix-id` and read id checks | 7 | none. The REQ-506 tests send real Svix ids that pass the check |
| REQ-1204 framework error envelopes: the receiver part | 8 | none |
| REQ-1303 receiver input checks | 14 | none. The REQ-506 tests send real Svix timestamps that pass the check |
| REQ-1405 raw HTTP errors: the receiver part | 11 | none |
| REQ-1502 bounded queue and stop: the receiver stop | 8 | none |
| REQ-1503 same errors everywhere: the receiver part | 7 | none |
| REQ-1504 settings that can work: the receiver part | 55 | none |
| REQ-1605 receiver limit | 3 | none |
| REQ-2503 trusted proxy | 5 | none |
| REQ-1801 start check: the receiver part | 2 | Covered by the REQ-1804 spec in `partner-site` |

The total is 238 unit tests in 18 files, and 5 system tests in 1 file. Some unit tests run in loops, so a grep for `it(` finds fewer. The component has no integration tests.

## System tests

`tests/system/req-506-system-receiver-flow.spec.ts` holds the 5 system tests:

- AC-1: one flow through four receivers, one per auth option, and the BFF.
- AC-2: three p95 measures.
- AC-3: a scan of the receiver and BFF logs for secrets.

The spec starts the four receivers and the BFF itself, so that AC-3 can read their logs. The portal is the only Playwright web server.

## Latency

| Measure | Target | Local p95 |
|---------|--------|-----------|
| Receipt, over 200 signed deliveries | under 50 ms | 2 ms |
| Delivery delay from send to stored event, over 20 Svix messages | under 2 s | 7 ms |
| BFF list, over 100 calls with 1000 events stored | under 100 ms | 4 ms |

## Commands

- Unit tests: `npm test` at the repo root, or see [Run the unit tests](README.md#run-the-unit-tests).
- System tests: see [Run the system tests](README.md#run-the-system-tests). They need a real Svix server with a loopback allowlist.

## Criteria that other components cover

- `partner-bff` unit tests cover the BFF views and the summary over the read API.
- The Mac check in `docs/mac-run-guide.md` covers a delivery from the Compose Svix server to a receiver on the Mac. CI can't cover it.
