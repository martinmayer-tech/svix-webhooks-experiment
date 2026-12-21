---
title: "Story Map - 0000047-test-round-1"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000047-test-round-1

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Call core-api with odd input | Read or link a record by the uppercase form of its id | US-001 | REQ-1101 |
| Call core-api with odd input | Send a `Money.amount` or an `offset` above `9007199254740991` and get 400 | US-001 | REQ-1101 |
| Call core-api with odd input | Delete a record with a JSON content type and no body, and get 204 | US-001 | REQ-1101 |
| Call core-api with odd input | Send a body with no content type, or a body over the size cap, and get 400 | US-001 | REQ-1101 |
| Publish events | Write ten orders of 100 lines at once and see ten events reach EventBridge | US-002 | REQ-1102 |
| Register an endpoint | Send a malformed endpoint URL to the portal and get 400 that names `url` | US-003 | REQ-1103 |
| Register an endpoint | Send a clean URL and see the portal store and send its normalised form | US-003 | REQ-1103 |
| Browse webhooks | Send a delivery whose `svix-id` breaks the `EventId` pattern and see the receiver refuse it | US-004 | REQ-1104 |
| Browse webhooks | Open each event the BFF lists | US-004 | REQ-1104 |
| Browse webhooks | Send a malformed cursor to the BFF and get 400 | US-004 | REQ-1104 |
| Load the site | Send a malformed or empty JSON body to any site route and get 404 | US-005 | REQ-1105 |
| Publish events | Measure the dispatch delay against the Svix application count | none | gap: out of scope |
| Harden services | Add rate limits, a durable outbox, and the other hardening items | none | gap: out of scope |

## Gaps

- Measure the dispatch delay against the Svix application count: backlog entry 0000039 needs a measurement run. The brief leaves it for a later round. `scope.md` lists it.
- Add rate limits, a durable outbox, and the other hardening items: backlog entries 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, and 0000046 stay for later rounds. `scope.md` lists them.
- The roadmap gains no candidate row. Rounds 2 to 5 (ADR-0016) already take both gaps.
