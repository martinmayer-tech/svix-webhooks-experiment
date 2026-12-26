---
title: "Verification Report - 0000051-test-round-5"
summary: "Each acceptance criterion checked by running the P0 probe scripts again against the fixed services."
---
# Verification Report - 0000051-test-round-5

## What ran

- The agent and the units ran the round 5 probe scripts again with `npx tsx`, after P2 and after the P3 rework. The scripts use raw sockets, real processes, the live Svix, and Chromium.
- The full clean-clone suite ran 3 times, at the baseline, after P2, and after the P3 rework. All 3 runs passed.
- Three old probe scripts end early now, because the services refuse the bad settings that those scripts try to use.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-1501 strict ids | HTTP API | verified | 288,602 generated `core-api` requests gave 0 mismatches. An event id with a `urn:uuid:` prefix fails validation |
| Brief AC-2, REQ-1502 bounded queue and stop | Side effects | verified | A queue that never answers logs one line for each failed call. `SIGTERM` during such a call ended the process in 9 ms. With no request open, each stop took about 250 ms |
| Brief AC-3, REQ-1503 same errors | Raw socket and HTTP API | verified | `core-api`, the dispatcher, and the portal gave 400 in the envelope with `nosniff` in all 15 raw cases. An unknown route gave 404 for each body tried |
| Brief AC-4, REQ-1504 settings | CLI | verified | Six services refused a bad `HOST` with one fixed line. The dispatcher refused a Svix URL with a user part or a query. The loaders refuse the other cases in unit tests |
| Brief AC-5, REQ-1505 portal bodies | HTTP API | verified | Latin-1 and UTF-16 bodies got 400. A token reissue with a JSON content type and no body got 200 |
| Brief AC-6, REQ-1506 lost replies | Side effects on the live Svix | verified | A lost create reply left no endpoint and no partner, and a retry made exactly one. A failed undo logged one line |
| Brief AC-7, REQ-1507 page limit | UI | verified | In Chromium, a hung BFF, a stalled body, and a held `/config.json` each showed the error after 10.0 s |

## Outside the criteria

- After a client resets a socket with 50 pipelined requests, a stop takes 250 ms. Before the rework it took 8 s.
- Three pipelined writes during a stop each get their reply.
- 30 requests on one socket leave 2 listeners. The first form of the rework left 31.
- A stop during a hung portal create deletes the record in about 0.5 s.
