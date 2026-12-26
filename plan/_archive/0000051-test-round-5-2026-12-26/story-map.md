---
title: "Story Map - 0000051-test-round-5"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000051-test-round-5

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Read records | Send an id with a `urn:uuid:` prefix and get 400 | US-001 | REQ-1501 |
| Publish an event | Meet an event id with a `urn:uuid:` prefix and see `api-events` refuse it | US-001 | REQ-1501 |
| Poll the queue | Meet an SQS that never answers and see one log line and a new poll | US-002 | REQ-1502 |
| Stop a service | Send `SIGTERM` during an open poll and see the dispatcher exit within 2 s | US-002 | REQ-1502 |
| Stop a service | Send `SIGTERM` with an idle client attached and see the service exit within 2 s | US-002 | REQ-1502 |
| Stop a service | Keep a request open across the stop and still get its reply | US-002 | REQ-1502 |
| Send raw HTTP | Send a malformed request to `core-api`, the dispatcher, or the portal and get the envelope with `nosniff` | US-003 | REQ-1503 |
| Call a route | Send a bad or large body to an unknown portal, BFF, or receiver route and get 404 | US-003 | REQ-1503 |
| Start a service | Set a bad `HOST` and see one line that never holds the value | US-004 | REQ-1504 |
| Start a service | Set a Svix URL with a user part, query, or fragment and see one named error | US-004 | REQ-1504 |
| Start a service | Set a token that no header can carry and see one named error | US-004 | REQ-1504 |
| Onboard a partner | Send Latin-1 text to the portal and get 400, with nothing stored | US-005 | REQ-1505 |
| Manage an endpoint | Delete an endpoint with a JSON content type and no body, and get 204 | US-005 | REQ-1505 |
| Manage an endpoint | Lose the Svix reply to a create and find no leftover endpoint | US-006 | REQ-1506 |
| Onboard a partner | Lose the Svix reply to a create and find no leftover partner | US-006 | REQ-1506 |
| Manage an endpoint | Meet a failed undo and see it in the log | US-006 | REQ-1506 |
| Browse webhooks | Meet a BFF that never answers and see the error text after 10 s | US-007 | REQ-1507 |
| Browse webhooks | See events in the order they happened | none | gap: out of scope |
| Harden services | Close the other open backlog entries | none | gap: out of scope |

## Gaps

- See events in order: no requirement sets an order, and ADR-0035 states that delivery keeps none. `scope.md` lists it.
- Close the other open backlog entries: they do not fit the 8-point budget. `scope.md` lists each one.
- The roadmap gains no candidate row. This is its last row, and the final report names the open entries.
