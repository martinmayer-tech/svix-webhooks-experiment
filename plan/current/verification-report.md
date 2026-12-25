---
title: "Verification Report - 0000050-test-round-4"
summary: "Each acceptance criterion checked by running the P0 probe scripts again against the fixed services."
---
# Verification Report - 0000050-test-round-4

## What ran

- The agent and the units ran the round 4 probe scripts again with `npx tsx`, after P2 and after the P3 rework. The scripts use Fastify `inject`, raw sockets, real processes, and Chromium.
- The full clean-clone suite ran 3 times, at the baseline, after P2, and after the P3 rework. All 3 runs passed.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-1401 charset and unknown routes | HTTP API | verified | Latin-1, bad UTF-8, and UTF-16 bodies returned 400 `VALIDATION_ERROR`. Every unknown `core-api` route returned 404 with a bad, oversized, or valid body |
| Brief AC-2, REQ-1401 settings | CLI | verified | An empty `HOST` bound 127.0.0.1. Eight bad `PORT` values and a used port each exited 1 with one named line and no stack trace |
| Brief AC-3, REQ-1402 bounded Svix calls | Side effects | verified | A listener that never answers made the dispatcher fail in 5,002 ms, down from 15,158 ms. The portal returned 502 in 5,002 ms with 1 Svix call |
| Brief AC-4, REQ-1403 dispatcher robustness | HTTP API and side effects | verified | `POST /nope` with 2 MB and `POST /health` with a bad body returned 404. A thrown `undefined` logged one line, and polling went on |
| Brief AC-5, REQ-1404 site late replies | UI | verified | In Chromium, a late failed list reply left the newer filtered list in place. A late detail reply stayed hidden after an error state |
| Brief AC-6, REQ-1405 raw HTTP errors | Raw socket | verified | The site, the BFF, and the receiver answered 6 malformed raw requests with 400 in their envelope, with `nosniff` |

## Outside the criteria

- After the rework, a Svix page loop stops on a repeated iterator after 2 calls, where it made 13,397 calls in 3 s.
- No `core-api` start line holds the `HOST` value or an API key.
- 20 parallel POSTs of one email still give 1 created and 19 refused.
