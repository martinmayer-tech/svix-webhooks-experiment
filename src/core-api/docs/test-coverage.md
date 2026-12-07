# core-api: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System API tests (Playwright) |
|-------------|---------------------|-------------------------------|
| REQ-001 products CRUD | 4 | 4 |
| REQ-002 list pagination | 3 | 3 |
| REQ-003 validation errors | 4 | 2 |
| REQ-004 API key auth | 4 | 3 |
| REQ-005 contract parity | 3 | 2 |
| NFR-001 latency | none | 1 |
| NFR-002 auth on every route | none | 1 |

## Commands

- Unit tests: `npm test` at the repo root.
- System API tests: `npm run test:system` at the repo root. Playwright starts the server with a new key for each run.

## Criteria that only unit tests cover

- REQ-002 AC-1: the system tests share one server, so the store is never empty.
- REQ-003 AC-3: a real server has no route that throws.
- REQ-005 AC-2: HTTP can't list the registered routes.
