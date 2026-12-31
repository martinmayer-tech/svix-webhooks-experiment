# aws-hosting: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| REQ-2601 hosted start | 3 in `service-images`, 4 in `core-api` | 1 in `service-images` |
| REQ-2602 templates | 21 | none |
| REQ-2603 local proof | none | 2 in `tests/system/req-2603-local-proof.spec.ts` |
| REQ-2604 deploy guide | 10 | The REQ-2603 spec runs the guide commands |
| REQ-2702 alarms | 7 | The REQ-2603 spec runs the log filters on the output of the containers |
| REQ-2703 redrive | 4 | 1 in the REQ-2603 spec, which stops the Svix database |

The total is 42 unit tests in 5 files and 3 system tests in 1 file.

- `cfn-lint` runs in CI as its own step.
- The unit tests load each service's settings with the values of its container. A setting that no service reads fails the test.
- The system tests run each task definition with its own order, volumes, health checks, and stop times.
