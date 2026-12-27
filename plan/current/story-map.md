---
title: "Story Map - 0000057-rate-limits"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000057-rate-limits

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Call an API | Send requests under the limit and see no change | US-001 | REQ-1602 |
| Call an API | Go over the request limit of `core-api`, the portal, or the BFF and get a 429 | US-001 | REQ-1602, REQ-1603, REQ-1604 |
| Call an API | Read the wait time and try again after it | US-003 | REQ-1601, REQ-1602 |
| Guess a credential | Send wrong keys, tokens, or signatures and get refused after 20 | US-002 | REQ-1602, REQ-1603, REQ-1605 |
| Deliver events | Send valid deliveries at any rate | US-002 | REQ-1605 |
| Set up a service | Set both limits, and see a bad value stop the start | US-004 | REQ-1601 |
| Set up a service | Share counts between instances | none | gap: out of scope |

## Gaps

- Share counts between instances: a shared count needs a store, and the north star allows no new database. `scope.md` lists it.
