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
| REQ-1402 bounded Svix calls: the dispatcher part | 2 | none |
| REQ-1403 dispatcher robustness | 4 | none |

The total is 47 unit tests in 9 files and 3 system tests in 1 file. The REQ-304 file builds 4 tests in a loop, one per required variable. A grep for `it(` finds 44 for that reason. The component has no integration tests.

## Commands

- Unit tests: `npm test` at the repo root. The root script runs every workspace.
- System tests: see [README.md](README.md). They need a real Svix server.

## Criteria that other components cover

- The Mac check in `docs/mac-run-guide.md` covers a real SQS queue, a real EventBridge rule, and the redrive policy. CI can't cover them.
