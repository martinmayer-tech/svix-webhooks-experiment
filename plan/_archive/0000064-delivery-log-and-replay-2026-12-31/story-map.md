---
title: "Story Map - 0000064-delivery-log-and-replay"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000064-delivery-log-and-replay

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Set up an endpoint | Send a test event | US-004 | REQ-2304 |
| Watch deliveries | Read the attempts | US-001 | REQ-2301 |
| Watch deliveries | Get an alarm for a failing endpoint | none | gap: out of scope |
| Repair | Retry one message | US-002 | REQ-2302 |
| Repair | Replay an outage | US-003 | REQ-2303 |
| Repair | Do it on the page | US-005 | REQ-2305 |
| Repair | Prove it on the whole system | US-006 | REQ-2306 |

## Gaps

- Get an alarm for a failing endpoint: `scope.md` defers it.
