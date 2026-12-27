# partner-site: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| Scaffold | 1 | none |
| REQ-601 site settings and headers | 38 | none |
| REQ-602 summary and list | none | `tests/system/req-602-summary-and-list.spec.ts` |
| REQ-603 filter, paging, and detail | none | `tests/system/req-603-filter-paging-detail.spec.ts` |
| REQ-604 empty and error states | none | `tests/system/req-604-empty-and-error-states.spec.ts` |
| REQ-605 system site flow | none | `tests/system/req-605-system-site-flow.spec.ts` |
| REQ-606 Mac site check | 13 | none |
| REQ-803 partner services: the site span | 2 | Covered by the `tracing` REQ-805 spec |
| REQ-1105 site client errors | 8 | none |
| REQ-1404 site late replies | 5 | none. The REQ-602 to REQ-604 specs still drive the page in Chromium |
| REQ-1405 raw HTTP errors: the site part | 11 | none |
| REQ-1502 bounded queue and stop: the site stop | 7 | none |
| REQ-1504 settings that can work: the site part | 5 | none |
| REQ-1703 site sign-in | none | `tests/system/req-1703-site-sign-in.spec.ts` |
| REQ-1507 site fetch limit | 22 | none. The REQ-602 to REQ-604 specs still drive the page in Chromium |
| REQ-1801 start check: the site part | 2 | none |
| REQ-1803 outbound check: the site part | 1 | none |
| REQ-1804 TLS flow | none | `tests/system/req-1804-tls-flow.spec.ts` |

The total is 115 unit tests in 13 files. The unit files are these:

- `tests/unit/test-u1-scaffold.test.ts` checks the workspace dependencies and the contract routes.
- `tests/unit/test-req-601-site-settings-and-headers.test.ts` checks the settings, the routes, the page policy, the config, and the static page.
- `tests/unit/test-req-606-mac-site-check.test.ts` reads the site section of `docs/mac-run-guide.md`.
- `tests/unit/test-req-803-partner-services.test.ts` checks the site server span and its log ids.
- `tests/unit/test-req-1105-site-client-errors.test.ts` checks that a framework 4xx error and a path with a broken percent code get 404 and no error-level line.
- `tests/unit/test-req-1404-site-late-replies.test.ts` runs the page script with a fake DOM and a fake `fetch`, and releases each reply in turn.
- `tests/unit/test-req-1405-raw-http-errors.test.ts` sends raw bytes over a socket to a server on port 0.
- `tests/unit/test-req-1502-bounded-queue-and-stop.test.ts` stops the site with idle and open sockets.
- `tests/unit/test-req-1502-stop-rule.test.ts` checks the stop rule alone, with pipelined, reset, and router-error sockets.
- `tests/unit/test-req-1504-settings-that-can-work.test.ts` checks the `HOST` rule and the start error.
- `tests/unit/test-req-1507-site-fetch-limit.test.ts` runs the page script with a fake clock. It covers the 10 s limit, late failures, and the config retry.
- `tests/unit/test-req-1801-start-check.test.ts` and `tests/unit/test-req-1803-outbound-check.test.ts` check the TLS settings and the `SITE_BFF_URL` scheme.

The system specs start a real receiver, a real BFF, and the site, then drive the page in Chromium. They feed events with signed deliveries straight to the receiver, so they need no Svix server. The total is 25 system tests in 6 specs. The component has no integration tests.

## Commands

- Unit tests: `npm test` at the repo root, or see [Run the unit tests](README.md#run-the-unit-tests).
- System tests: see [Run the system tests](README.md#run-the-system-tests).

## Criteria that other components cover

- The Mac check in `docs/mac-run-guide.md` opens the page in Safari and in Chrome against the Compose Svix server. CI can't cover it.
