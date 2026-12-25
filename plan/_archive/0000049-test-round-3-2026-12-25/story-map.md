---
title: "Story Map - 0000049-test-round-3"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000049-test-round-3

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Publish events | Read in the docs that a retried entry may arrive after later entries | US-001 | REQ-1301 |
| Publish events | Stop `core-api` while a `PutEvents` call hangs and see the full drop count in one log line | US-001 | REQ-1301 |
| Publish events | Read an event whose `occurredAt` equals its record's `createdAt` or `updatedAt` | US-001 | REQ-1301 |
| Register an endpoint | Pick an API key header name that Svix refuses and get 400 | US-002 | REQ-1302 |
| Change endpoint auth | Meet a Svix fault mid-change and see the view still match what Svix sends | US-002 | REQ-1302 |
| Onboard a partner | Meet a Svix fault mid-onboarding and find no half-made partner in the list | US-002 | REQ-1302 |
| List event types | Meet a Svix fault and get the 502 that the contract lists | US-002 | REQ-1302 |
| Start the receiver | Set a signing secret with a bad base64 body and see an error that names the variable only | US-003 | REQ-1303 |
| Take a delivery | Send a signed delivery with an odd `svix-timestamp` and get 400 | US-003 | REQ-1303 |
| Start the BFF | Set a `RECEIVER_URL` with a user part and see an error that names the variable only | US-004 | REQ-1304 |
| Read the summary | Meet a receiver 400 on the summary call and get the listed 502 | US-004 | REQ-1304 |
| Publish events | Keep event order across a retry at EventBridge | none | gap: out of scope |
| Change endpoint auth | Put the old Svix header values back after a failed change | none | gap: out of scope |
| Publish events | Measure the dispatch delay against the Svix application count | none | gap: out of scope |
| Harden services | Add rate limits, a durable outbox, and the other hardening items | none | gap: out of scope |

## Gaps

- Keep event order across a retry at EventBridge: EventBridge keeps no order, and consumers drop repeats by `Detail.id` (ADR-0010). ADR-0035 records the choice. `scope.md` lists it.
- Put the old Svix header values back: the portal never reads a header value back (ADR-0018). ADR-0036 writes the metadata first and undoes it instead. `scope.md` lists it.
- Measure the dispatch delay against the Svix application count: backlog entry 0000039 needs a measurement run. `scope.md` lists it.
- Add rate limits, a durable outbox, and the other hardening items: eight backlog entries stay for later rounds, as `scope.md` names them.
- The roadmap gains no candidate row. Rounds 4 and 5 (ADR-0016) already take every gap that serves the north star.
