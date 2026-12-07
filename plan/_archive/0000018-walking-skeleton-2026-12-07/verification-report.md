---
title: "Verification Report - 0000018-walking-skeleton"
summary: "Each acceptance criterion checked against the running core-api."
---
# Verification Report - 0000018-walking-skeleton

## What ran

- `core-api` through `npx tsx src/server.ts` on `127.0.0.1:3210`, with one random key made for the run. The agent stopped the process after the checks.
- `curl` sent each request. The agent read the status and body of each response.
- The server log held no copy of the key.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-001 AC-1 create and read back | HTTP request | verified | POST returned a UUID id. GET returned 200 with the same name, SKU, and price |
| REQ-001 AC-2 update | HTTP request | verified | PATCH returned 200 with the new name and an `updatedAt` 40 ms later |
| REQ-001 AC-3 delete | HTTP request | verified | DELETE returned 204. GET then returned 404 `NOT_FOUND` |
| REQ-002 AC-1 empty list | HTTP request | verified | GET on a new server returned `data: []` and `total: 0` |
| REQ-002 AC-2 pages | HTTP request | verified | With 5 products, `limit=2&offset=2` returned the third and fourth, `next: 4`, `previous: 0` |
| REQ-002 AC-3 bad limit | HTTP request | verified | `limit=0` returned 400 `VALIDATION_ERROR` with field `limit` |
| REQ-003 AC-1 missing field | HTTP request | verified | A body with no `name` returned 400 with field `name` |
| REQ-003 AC-2 bad id | HTTP request | verified | `/api/v1/products/not-a-uuid` returned 400 with field `id` |
| REQ-003 AC-3 internal fault | none | not-verifiable | The running service has no route that throws. The unit test injects a failing store |
| REQ-003 rework, no body coercion | HTTP request | verified | `"name": 123` and `"amount": "5"` returned 400 with both fields |
| REQ-004 AC-1 missing or wrong key | HTTP request | verified | No key, a wrong key, and `/%61pi/v1/products` each returned 401 `UNAUTHORIZED` |
| REQ-004 AC-2 public routes | HTTP request | verified | `GET /health` with no key returned 200 `{"status":"ok"}` |
| REQ-004 AC-3 no configured key | CLI | verified | Start-up with an empty `CORE_API_KEYS` exited 1 with a message that names `CORE_API_KEYS` |
| REQ-005 AC-1 served contract | HTTP request | verified | `GET /openapi.yaml` returned 200 with `application/yaml` |
| REQ-005 AC-2 parity | none | not-verifiable | HTTP can't list registered routes. The unit test compares the route table with the contract |
| REQ-005 AC-3 responses match the contract | HTTP request | verified | The Playwright system run validated every JSON response against the contract with Ajv, 16 tests |
| REQ-006 AC-1 green run | none | not-verifiable in P3 | CI runs on the PR in P4. The same five steps exit 0 in a clean clone |
| REQ-006 AC-2 red run | CLI | verified | Before each P2 fix, `npx vitest run` exited 1 on the new failing test |
| REQ-007 AC-1 guide exists | File inspection | verified | `docs/mac-run-guide.md` holds the Check, Command, Reason, and Component columns with one row |
| NFR-001 p95 under 100 ms | HTTP request | verified | p95 was 3.85 ms over 200 calls in the system run |
