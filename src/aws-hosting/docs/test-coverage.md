# aws-hosting: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| REQ-2601 hosted start | 3 in `service-images`, 4 in `core-api` | 1 in `service-images` |
| REQ-2602 templates | 21 | none |
| REQ-2603 local proof | none | 2 in `tests/system/req-2603-local-proof.spec.ts` |
| REQ-2803 invite a partner | none | 1 in the REQ-2603 spec, which runs the invite steps |
| REQ-2604 deploy guide | 10 | The REQ-2603 spec runs the guide commands |
| REQ-2702 alarms | 8 | The REQ-2603 spec runs the log filters on the output of the containers |
| REQ-2703 redrive | 5 | 1 in the REQ-2603 spec, which stops the Svix database |

The total is 44 unit tests in 5 files and 4 system tests in 1 file.

- `cfn-lint` runs in CI as its own step.
- The unit tests load each service's settings with the values of its container. A setting that no service reads fails the test.
- The system tests run each task definition with its own order, volumes, health checks, and stop times.
