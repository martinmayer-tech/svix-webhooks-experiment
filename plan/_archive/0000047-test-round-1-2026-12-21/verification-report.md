---
title: "Verification Report - 0000047-test-round-1"
summary: "Each acceptance criterion checked by running the P0 probe scripts again against the fixed services."
---
# Verification Report - 0000047-test-round-1

## What ran

- The agent ran the 9 P0 probe scripts again with `npx tsx`, once after P2 and once after the P3 rework. Each script builds the service in process and sends crafted requests through `inject` or `fetch`.
- The outbox probe ran 10 concurrent orders of 100 lines through `core-api` against a fake AWS client. The fake refuses any `PutEvents` call over 262,144 bytes.
- A new probe sent `GET /%E0%A4%A` to `core-api` and `partner-site`.
- The full clean-clone suite ran 3 times. The second run caught a test helper race, which P3 fixed.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-1101 AC-1 uppercase id | HTTP API | verified | `GET /api/v1/categories/{ID}` with an uppercase id returned 200 and the lowercase id. Before the fix, it returned 404 |
| Brief AC-1, REQ-1101 AC-2 safe limits | HTTP API | verified | `price.amount` 1e21 and `offset` 1e21 and 1e300 each returned 400 `VALIDATION_ERROR` naming the field |
| Brief AC-1, REQ-1101 AC-3 unreadable body | HTTP API | verified | A body with no content type returned 400 `VALIDATION_ERROR`, not 415. A broken percent code returned 400 in the error envelope |
| Brief AC-2, REQ-1101 AC-3 empty `DELETE` body | HTTP API | verified | `DELETE` with `content-type: application/json` and no body returned 204. The system test covers every resource over a real socket |
| Brief AC-3, REQ-1102 outbox size | Side effects | verified | 10 orders returned 201. Fake AWS took 2 calls of 261,702 and 112,158 bytes, refused none, and dropped none |
| Brief AC-4, REQ-1103 portal URL | HTTP API | verified | A leading space, a tab, `https:host`, a backslash, and an empty user part each returned 400. A Unicode host stored as `https://xn--exmple-cua.com/` |
| Brief AC-5, REQ-1104 receiver id | HTTP API | verified | Ids with a dot, a slash, 300 characters, or Unicode each returned 400 on receipt. A read of an odd id returned 404 |
| Brief AC-5, REQ-1104 BFF cursor | HTTP API | verified | Three malformed cursors each returned 400 `VALIDATION_ERROR` naming `cursor` within 1 ms. Before the fix, they returned 502 |
| Brief AC-6, REQ-1105 site errors | HTTP API | verified | `POST`, `PUT`, and `DELETE` with a JSON body returned 404 on every path. `GET /%E0%A4%A` returned 404 with `nosniff` |

## Outside the criteria

- The receiver probe printed no `FSTDEP022` warning after the rework.
- The REQ-506 receipt test failed once in a clean clone with 401. Its helper read the clock twice, so a second boundary split the signed and stamped times. One read now serves both, and the next full suite passed.
