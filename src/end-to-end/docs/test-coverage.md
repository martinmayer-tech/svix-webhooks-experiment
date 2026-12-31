# end-to-end: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| REQ-901 full flow | none | 4 in `tests/system/req-901-full-flow.spec.ts` |
| REQ-902 edge cases | none | 3 in `tests/system/req-902-edge-cases.spec.ts` |
| REQ-903 flow timing | none | 2 in `tests/system/req-901-full-flow.spec.ts` |
| REQ-2206 two partners | none | 2 in `tests/system/req-2206-two-partners.spec.ts` |
| REQ-2306 self repair | none | 1 in `tests/system/req-2306-self-repair.spec.ts` |
| REQ-2405 no lost event | none | 1 in `tests/system/req-2405-no-lost-event.spec.ts` |
| REQ-2504 from images | none | 1 in `tests/system/req-2504-from-images.spec.ts` |
| REQ-904 Mac coverage map | 10 | none |

The total is 10 unit tests in 1 file and 14 system tests in 6 files. The component has no integration tests.

- `tests/unit/test-req-904-mac-coverage-map.test.ts` reads `plan/north-star.md` and `docs/mac-run-guide.md`. It checks one row per north-star item, a link for each Mac check, and a failure on a removed row or link.
- `tests/system/req-901-full-flow.spec.ts` checks the child environment (NFR-004), the four endpoints from the portal page, all 11 types at each BFF, and the site page. Its REQ-903 block then checks the flow time and the secret scan on the same stack.
- `tests/system/req-902-edge-cases.spec.ts` checks a rejected write, a deleted endpoint, and a stopped receiver.
- `tests/system/req-2306-self-repair.spec.ts` starts with no receiver. The partner sees the failure on the page, starts the receiver, retries, and sends a test event.
- `tests/system/req-2405-no-lost-event.spec.ts` rotates the secret on the page while the receiver holds the old one. It then moves the endpoint to a second receiver. Each event arrives at the first attempt.
- `tests/system/req-2504-from-images.spec.ts` builds the six images and runs the services in containers. The bus goes down, `core-api` stops, and a new container delivers the waiting event. It runs on Linux only.

## Measured targets

One run of both spec files gave these values.

| Target | Limit | Measured |
|--------|-------|----------|
| Flow time p95 over 80 samples (REQ-903 AC-1) | 5 s | 68 ms |
| Flow time p95 per BFF | 5 s | 66 to 68 ms |
| Playwright run time for both spec files (REQ-903 AC-3) | 3 min | 17.0 s |

## Commands

- Unit test: see [Run the unit test](README.md#run-the-unit-test).
- System specs: see [Run the system specs](README.md#run-the-system-specs).

## Criteria that other components cover

- Trace checks run in the `tracing` REQ-805 spec.
- Real AWS runs only in the Mac run guide checks. CI can't cover them.
