---
title: "Story Map - 0000065-endpoint-control"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000065-endpoint-control

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Move a receiver | Change the URL and event types | US-001 | REQ-2401 |
| Move a receiver | Do it on the page | US-004 | REQ-2404 |
| Protect the endpoint | Read the signing secret on the page | US-004 | REQ-2404 |
| Protect the endpoint | Rotate the signing secret | US-002 | REQ-2402 |
| Recover | Turn the endpoint on | US-003 | REQ-2403 |
| Recover | Get the events of the time off | none | gap: out of scope |
| Prove it | Rotate and move on the whole system | US-005 | REQ-2405 |

## Gaps

- Get the events of the time off: `scope.md` defers it.
