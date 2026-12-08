---
title: "Story Map - 0000020-eventbridge-api-events"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000020-eventbridge-api-events

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Read the event contract | Read the JSON Schema of one of the 11 event types | US-001 | REQ-001 |
| Read the event contract | Check an event against its schema in code | US-001 | REQ-001 |
| Emit events | Get one event for each successful `core-api` write | US-002 | REQ-002 |
| Emit events | Get no event for a refused write | US-002 | REQ-002 |
| Publish events | Send queued events to the bus in batches of at most 10 | US-003 | REQ-003 |
| Publish events | Retry a failed call or entry with backoff | US-003 | REQ-003 |
| Publish events | See the events arrive at a bus endpoint in a system test | US-003 | REQ-005 |
| Publish events | Check the flow against a real EventBridge bus on the Mac | US-003 | REQ-006 |
| Run locally | Start `core-api` with no AWS setting and publish nothing | US-004 | REQ-004 |
| Run locally | Get a clear start-up error for a half-set EventBridge setting | US-004 | REQ-004 |
| Publish events | Keep queued events across a process restart | none | gap: out of scope |
| Read the event contract | Browse the schemas in the EventBridge schema registry | none | gap: out of scope |

## Gaps

- Keep queued events across a process restart: the brief rules out a durable outbox, so `scope.md` lists it as out of scope. The north star allows in-memory data, so the roadmap gets no row.
- Browse the schemas in the EventBridge schema registry: the brief lists the registry as out of scope. Partners read the schemas through Svix in row 4, so the roadmap gets no row.
