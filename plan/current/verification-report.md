---
title: "Verification Report - 0000048-test-round-2"
summary: "Each acceptance criterion checked by running the P0 probe scripts again against the fixed services."
---
# Verification Report - 0000048-test-round-2

## What ran

- The agent ran the round 2 probe scripts again with `npx tsx`, once after P2 and once after the P3 rework. Each script builds the service in process and sends crafted requests through `inject`.
- A new host probe passed 16 URLs through the portal URL parser and `isPrivateHost`.
- The full clean-clone suite ran 3 times. The first run failed REQ-305 AC-3 by 3 ms with 48 stale Svix applications. The next 2 runs passed after the agent deleted them.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-1201 page numbers | HTTP API | verified | `Infinity`, `-Infinity`, `NaN`, `1e400`, `1e1`, `0x10`, and `0b11` each returned 400 `VALIDATION_ERROR` naming `limit` or `offset`. No reply held `null`. `HEAD` gets the same 400 |
| Brief AC-2, REQ-1202 oversized event | Side effects | verified | The REQ-1202 unit test sends an entry over 262,144 bytes through a size-checking fake. The fake gets no call that holds it, and one error line names its id, type, and size |
| Brief AC-3, REQ-1203 code points | HTTP API | verified | Partner names of 51 and 100 emoji and a description of 101 emoji returned 201 |
| Brief AC-4, REQ-1203 private hosts | CLI | verified | 13 internal forms returned true, including `0x7f000001`, `2130706433`, `127.1`, `[::ffff:127.0.0.1]`, `[fd00:ec2::254]`, and `LOCALHOST.`. `hooks.example`, `8.8.8.8`, and `[2606:4700::1]` returned false |
| Brief AC-5, REQ-1204 bad URL | HTTP API | verified | `/%E0%A4%A` returned 400 `VALIDATION_ERROR` with `nosniff` from the portal, the receiver, the BFF, and the dispatcher. No body held the raw path |
| Brief AC-6, REQ-1204 long path part | HTTP API | verified | A long path part returned 404 `NOT_FOUND` with `nosniff` from the portal, the receiver, and the BFF. An unknown dispatcher path returned 404 in the `core-api` envelope |

## Outside the criteria

- After the rework, all 15 probed replies carry `nosniff`, ordinary 404 replies included.
- REQ-305 measured a dispatch p95 of 2,003 ms with 48 stale Svix applications and 364 ms with none. Backlog 0000039 holds the measurement.
