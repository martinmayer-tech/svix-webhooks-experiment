---
title: "Story Map - 0000021-svix-webhook-dispatch"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000021-svix-webhook-dispatch

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Learn the event types | See the 11 event types in Svix | US-001 | REQ-301 |
| Learn the event types | Read each type's JSON Schema in Svix | US-001 | REQ-301 |
| Move events to Svix | Receive EventBridge events from an SQS queue | US-002 | REQ-302 |
| Move events to Svix | Drop a body that fails its schema, with an error log | US-002 | REQ-302 |
| Move events to Svix | Send each event to every Svix application | US-003 | REQ-303 |
| Move events to Svix | Get one message for a repeated event | US-003 | REQ-303 |
| Move events to Svix | Keep an event on the queue when Svix fails | US-003 | REQ-302 |
| Run locally | Start the dispatcher with clear errors for a bad setting | US-004 | REQ-304 |
| Run locally | Check the dispatcher is alive at `/health` | US-004 | REQ-304 |
| Run locally | See a `core-api` write arrive in a real Svix server in a test | US-004 | REQ-305 |
| Run locally | Check the flow against a real queue and rule on the Mac | US-004 | REQ-306 |
| Receive webhooks | Register an endpoint with an auth option | none | gap: out of scope |
| Receive webhooks | Verify and store a delivered webhook | none | gap: out of scope |

## Gaps

- Register an endpoint with an auth option: roadmap row 5 covers it, so `scope.md` lists it as out of scope.
- Verify and store a delivered webhook: roadmap row 6 covers it, so `scope.md` lists it as out of scope.
