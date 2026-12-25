---
title: "Verification Report - 0000049-test-round-3"
summary: "Each acceptance criterion checked by running the P0 probe scripts again against the fixed services."
---
# Verification Report - 0000049-test-round-3

## What ran

- The agent ran the round 3 probe scripts again with `npx tsx`, after P2 and after the P3 rework. Each script builds the service in process and sends crafted requests through `inject`, or calls the real Svix server.
- A new settings probe passed 3 receiver URLs through the BFF settings check.
- The full clean-clone suite ran 3 times, at the baseline, after P2, and after the P3 rework. All 3 runs passed.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-1301 close count and event time | Side effects | verified | A close during a hung call logged `dropped` 12 for 12 events. 0 of 300 concurrent updates had an `occurredAt` behind `updatedAt`. 0 of 50 deletes came before the last update |
| Brief AC-2, REQ-1301 event order docs | Docs test | verified | The REQ-1301 docs test reads the sentence in `src/core-api/docs/data-contract.md`. The probe still shows order 1, 2, 0, as the docs now state |
| Brief AC-3, REQ-1302 header names and undo | HTTP API | verified | Real Svix refused 22 names, and the portal list covers each. After a failed metadata write the view showed `bearer` while Svix sent `Authorization`. A failed onboarding left 0 orphan applications |
| Brief AC-4, REQ-1302 event types 502 | HTTP API | verified | `GET /v1/event-types` returned 502 on a Svix fault, and the reply fits `openapi.yaml` |
| Brief AC-5, REQ-1303 secret and timestamp | CLI and HTTP API | verified | `whsec_`, `whsec_!!!!`, and `whsec_AA` got the fixed message with no part of the secret. `+N`, `Nabc`, and `N.9` returned 400 and stored nothing |
| Brief AC-6, REQ-1304 receiver URL and summary | CLI and HTTP API | verified | Both URLs with a user part got the fixed message with no password. A receiver 400 made `/v1/summary` return 502, while `/v1/webhooks` kept 400 |

## Outside the criteria

- The P3 rework refused 4 more header names and keys shorter than 24 bytes. The S-006 and S-007 probes confirm both.
- A hung Svix call still takes about 15 s to return 502. Backlog 0000054 holds it.
