---
title: "Story Map - 0000023-partner-receiver-bff-site"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000023-partner-receiver-bff-site

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Run the receiver | Start the receiver with clear errors for a bad setting | US-001 | REQ-501 |
| Run the receiver | Pick the auth option that matches the registered endpoint | US-001 | REQ-501 |
| Run the receiver | Check both services are alive at `/health` | US-001 | REQ-501 |
| Receive a delivery | Get 401 for a missing or wrong auth header | US-002 | REQ-502 |
| Receive a delivery | Get 401 for a bad signature or an old timestamp | US-002 | REQ-502 |
| Receive a delivery | Get 413 for a body over 256 KiB | US-002 | REQ-502 |
| Keep each message once | Get 204 for a repeat `svix-id` and keep one event | US-003 | REQ-503 |
| Keep each message once | Get 400 for a payload that breaks its event schema | US-003 | REQ-503 |
| Keep each message once | Drop the oldest event when the store is full | US-003 | REQ-503 |
| Read stored events | List events newest first with a read token | US-004 | REQ-504 |
| Read stored events | Filter by event type and page with a cursor | US-004 | REQ-504 |
| Read stored events | Read one event, or get 404 | US-004 | REQ-504 |
| Serve a site | List and read webhook views | US-005 | REQ-505 |
| Serve a site | Read a summary with counts per event type | US-005 | REQ-505 |
| Serve a site | Get 502 when the receiver fails or is slow | US-005 | REQ-505 |
| Prove the flow | See Svix deliver to one receiver per auth option, and the BFF list each event | US-006 | REQ-506 |
| Prove the flow | Meet the receipt, delivery delay, and BFF list latency targets | US-006 | REQ-506 |
| Prove the flow | Check the receiver and BFF against Compose Svix on the Mac | US-007 | REQ-507 |
| Serve a site | Show events on a partner web page | none | gap: out of scope |
| Serve a site | Sign in to the BFF as a partner user | none | gap: out of scope |
| Keep each message once | Keep events across a receiver restart | none | gap: out of scope |

## Gaps

- Show events on a partner web page: roadmap row 0000041 builds the site, so `scope.md` lists it as out of scope.
- Sign in to the BFF as a partner user: the brief puts BFF sign-in out of scope, so `scope.md` lists it.
- Keep events across a receiver restart: the north star allows no database, so `scope.md` lists it as out of scope.
- The roadmap gains no candidate row. Row 0000041 holds the site, and the north star rules out a store.
