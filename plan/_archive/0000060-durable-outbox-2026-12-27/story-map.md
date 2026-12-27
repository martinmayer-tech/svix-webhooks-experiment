---
title: "Story Map - 0000060-durable-outbox"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000060-durable-outbox

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Set up `core-api` | Name the outbox file, and see a bad path stop the start | US-001 | REQ-1901 |
| Take a write | Keep its event on disk before the answer | US-001 | REQ-1901 |
| Take a write | Go on when the disk is full | US-001 | REQ-1901 |
| Restart | Send the kept events in order | US-002 | REQ-1902 |
| Restart | Refuse a file that another process uses | US-002 | REQ-1902 |
| Lose the bus | Keep each event until the bus is back | US-003 | REQ-1903 |
| Lose the bus | Stop, and keep what is left | US-003 | REQ-1903 |
| Lose the host | Keep the products and orders too | none | gap: out of scope |

## Gaps

- Keep the products and orders too: ADR-0004 keeps them in memory. `scope.md` lists it.
