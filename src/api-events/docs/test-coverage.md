# api-events: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) |
|-------------|---------------------|
| REQ-001 event schemas | 3 |
| REQ-1501 strict UUID ids | 3 |
| REQ-2204 owned events | 10 |
| REQ-2304 schema examples | 11 |

The total is 27 unit tests in 4 files, from a Vitest run. The component has no system tests, because it runs no service.

## Commands

- Unit tests: `npm test` at the repo root. The root script runs every workspace.
- One workspace: `npm test --workspace @svix-webhooks-experiment/api-events`.

## Criteria that other components cover

- The emission of each event from a route: the `core-api` unit tests and system tests cover it.
- Validation of the events that reach the fake bus: the `core-api` system tests cover it.
