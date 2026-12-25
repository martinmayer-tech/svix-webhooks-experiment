---
title: "Story Map - 0000050-test-round-4"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000050-test-round-4

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Write a record | Send a Latin-1 body with `charset=iso-8859-1` and get 400 | US-001 | REQ-1401 |
| Write a record | Send bytes that are not valid UTF-8 and get 400, with nothing stored | US-001 | REQ-1401 |
| Call a route | Send a bad JSON body to an unknown `core-api` route and get 404 | US-001 | REQ-1401 |
| Start `core-api` | Leave `HOST` empty and see the service bind to 127.0.0.1 | US-001 | REQ-1401 |
| Start `core-api` | Set a bad `PORT` or a used port and see one line that names the fault | US-001 | REQ-1401 |
| Dispatch an event | Meet a Svix that never answers and see the call fail within 6 s | US-002 | REQ-1402 |
| Onboard a partner | Meet a Svix that never answers and get 502 within 6 s | US-002 | REQ-1402 |
| Check dispatcher health | Send a bad JSON body to an unknown dispatcher route and get 404 | US-003 | REQ-1403 |
| Poll the queue | Meet a receive that rejects with a non-Error and see one log line and a new poll | US-003 | REQ-1403 |
| Browse webhooks | Change the filter while an older list call is open and keep the newer list | US-004 | REQ-1404 |
| Browse webhooks | Refresh while an older summary call is open and keep the newer state | US-004 | REQ-1404 |
| Open a webhook | Meet an error while a detail call is open and see no detail open later | US-004 | REQ-1404 |
| Send raw HTTP | Send a malformed request line or an oversized header to the site and get its envelope with `nosniff` | US-005 | REQ-1405 |
| Send raw HTTP | Send the same to the BFF and the receiver and get each envelope with `nosniff` | US-005 | REQ-1405 |
| Stop a service | Stop a service while a keep-alive socket stays open, within a set bound | none | gap: out of scope |
| Browse webhooks | See a page timeout when the BFF never answers | none | gap: out of scope |
| Harden services | Close the open security findings in backlog 0000053 and 0000054 | none | gap: out of scope |

## Gaps

- Stop a service within a set bound: no rule bounds the stop time today. Discovery names it as observed, not a bug. `scope.md` lists it.
- See a page timeout: the brief puts a site page timeout out of scope. `scope.md` lists it.
- Close the open security findings: round 5 (ADR-0016) takes backlog 0000053 and 0000054. `scope.md` lists it.
- The roadmap gains no candidate row. Round 5 already takes every gap that serves the north star.
