# aws-hosting: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| REQ-2601 hosted start | 3 in `service-images`, 4 in `core-api` | 1 in `service-images` |
| REQ-2602 templates | 21 | none |
| REQ-2603 local proof | none | 2 in `tests/system/req-2603-local-proof.spec.ts` |
| REQ-2604 deploy guide | 10 | The REQ-2603 spec runs the guide commands |

The total is 31 unit tests in 3 files and 2 system tests in 1 file.

- `cfn-lint` runs in CI as its own step.
- The unit tests load each service's settings with the values of its container. A setting that no service reads fails the test.
- The system tests run each task definition with its own order, volumes, health checks, and stop times.
