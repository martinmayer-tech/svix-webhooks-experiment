---
title: "Verification Report - 0000057-rate-limits"
summary: "Each acceptance criterion checked against running services over HTTP."
---
# Verification Report - 0000057-rate-limits

## What ran

- The agent started the portal, receiver, and BFF with `node --import tsx src/server.ts`, against the local Svix server v1.105.0. A script sent real HTTP requests to each one, then stopped them.
- The `core-api` system spec starts its own `core-api` process on port 3005.
- The agent ran each new unit test on the old code first, and each one that states new behaviour failed there.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-1604 AC-1 request limit | HTTP API | verified | 620 BFF reads gave 600 replies of 200 and 20 of 429. The 429 held `Retry-After: 59` and `RATE_LIMITED`. `/health` still gave 200 |
| Brief AC-1, REQ-1602 AC-1 and REQ-1603 AC-3 identity limits | HTTP API, in process | verified | One key over 4 addresses got 429 on the fourth, and another key got 200. One partner did the same |
| Brief AC-2, REQ-1602 AC-2 and AC-3 wrong keys | HTTP API | verified | A started `core-api` with a limit of 3 gave 401 three times, then 429 for the right key |
| Brief AC-2, REQ-1603 AC-1 fake partner tokens | HTTP API | verified | 40 fake tokens gave 20 replies of 401 and 20 of 429. The right operator token then got 429 |
| REQ-1603 AC-2 Svix fault | HTTP API, in process | verified | 30 failed Svix calls gave 502 each, and the next good call gave 200 |
| Brief AC-3, REQ-1605 AC-1 and AC-2 receiver | HTTP API | verified | 25 wrong read tokens gave 20 replies of 401 and 5 of 429. A delivery from that address still reached the signature check |
| Brief AC-4 contracts | CLI | verified | The reviewer compared each contract with the routes that can send 429 |
| Brief AC-5, REQ-1601 AC-3 bad setting | CLI | verified | `core-api`, the portal, the receiver, and the BFF each exited 1 with a line that names the variable |
| REQ-1601 AC-1 and AC-2 counts and memory | in process | verified | The store held 10,000 entries after 1,000,000 callers |

## Not verifiable

None.
