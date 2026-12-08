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
| Categories CRUD | 3 | 2 |
| Product category link | 3 | 3 |
| Customers CRUD | 3 | 3 |
| Order create and read | 3 | 3 |
| Order status machine | 3 | 3 |
| Referential integrity | 3 | 3 |
| Contract and auth coverage for the new routes | 3 | 1, plus the NFR-002 sweep |
| Order create latency | 1 | 1 |
| No customer data in the logs | 1 | none |

## Commands

- Unit tests: `npm test` at the repo root.
- System API tests: `npm run test:system` at the repo root. Playwright starts the server with a new key for each run.

## Criteria that only unit tests cover

- REQ-002 AC-1: the system tests share one server, so the store is never empty.
- REQ-003 AC-3: a real server has no route that throws.
- REQ-005 AC-2: HTTP can't list the registered routes.
- Category list paging: the products pagination spec covers the shared page logic.
- Contract parity for the new routes: HTTP can't list the registered routes.
- Log privacy: the system tests can't read the server's log stream.
