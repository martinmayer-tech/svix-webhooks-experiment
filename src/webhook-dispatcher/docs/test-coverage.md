# webhook-dispatcher: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| Scaffold | 1 | none |
| REQ-301 event type registry | 5 | Covered by the REQ-305 tests |
| REQ-302 SQS consumer | 9 | Covered by the REQ-305 tests |
| REQ-303 Svix sender | 8 | Covered by the REQ-305 tests |
| REQ-304 settings and health | 10 | Covered by the REQ-305 tests |
| REQ-305 system dispatch flow | none | 3 |
| NFR-001 dispatch delay | none | Covered by the REQ-305 tests |
| REQ-802 event trace: `AWSTraceHeader`, the process span, and the Svix client spans | 4 | Covered by the `tracing` REQ-805 spec |
| REQ-1204 framework error envelopes: the dispatcher part | 4 | none |
| REQ-1402 bounded Svix calls: the dispatcher part | 4 | none |
| REQ-1403 dispatcher robustness | 5 | none |
| REQ-1502 bounded queue and stop: the SQS limits and the dispatcher stop | 19 | none |
| REQ-1503 same errors everywhere: the dispatcher part | 13 | none |
| REQ-1504 settings that can work: the dispatcher part | 22 | none |
| REQ-1801 start check: the dispatcher part | 2 | none |
| REQ-1803 outbound check: the dispatcher part | 4 | none |
| REQ-2001 calls in flight | 2 | none |
| REQ-2107 quiet logs: the dispatcher part | 2 | none |
| REQ-2002 partner count | none | 1 |
| REQ-2205 routed dispatch | 4 | Covered by the REQ-305 flow |
| REQ-2502 stop during the start | 1 | none |
| REQ-2901 kept events | 5 in the REQ-302 and REQ-2205 files | The hosting spec of REQ-2603 |
| REQ-2902 true delivery | 19 | The hosting spec of REQ-2904 |
| REQ-2003 clean test server | none | The global set-up of the five suites that use Svix |

The total is 138 unit tests in 19 files and 4 system tests in 2 files. Some unit tests run in loops, so a grep for `it(` finds fewer. The component has no integration tests.

## Commands

- Unit tests: `npm test` at the repo root. The root script runs every workspace.
- System tests: see [README.md](README.md). They need a real Svix server.

## Criteria that other components cover

- The Mac check in `docs/mac-run-guide.md` covers a real SQS queue, a real EventBridge rule, and the redrive policy. CI can't cover them.
