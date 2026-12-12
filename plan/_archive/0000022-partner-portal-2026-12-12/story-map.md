---
title: "Story Map - 0000022-partner-portal"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000022-partner-portal

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Run the portal | Start the portal with clear errors for a bad setting | US-001 | REQ-401 |
| Run the portal | Check the portal is alive at `/health` | US-001 | REQ-401 |
| Onboard a partner | Create a partner and get a one-time token | US-001 | REQ-402 |
| Onboard a partner | List partners without their tokens | US-001 | REQ-402 |
| Onboard a partner | Reissue a lost token | US-001 | REQ-402 |
| Sign in | Call the portal with a partner token | US-002 | REQ-403 |
| Sign in | Get 401 for a missing or wrong token | US-002 | REQ-403 |
| Sign in | Never reach another partner's endpoints | US-002 | REQ-403 |
| Register an endpoint | Pick the event types to receive | US-003 | REQ-404 |
| Register an endpoint | Pick None, Bearer, API key, or Basic auth | US-003 | REQ-404 |
| Register an endpoint | Get 400 with the field named for a bad body | US-003 | REQ-404 |
| Look after endpoints | List and read endpoints, with no secret shown | US-004 | REQ-404 |
| Look after endpoints | Replace the auth of an endpoint | US-004 | REQ-404 |
| Look after endpoints | Read the signing secret | US-004 | REQ-404 |
| Look after endpoints | Delete an endpoint | US-004 | REQ-404 |
| Use the page | Sign in, register, list, and delete on one web page | US-005 | REQ-405 |
| Prove the flow | See a delivered webhook carry each auth header in a test | US-003 | REQ-406 |
| Prove the flow | Check the portal against Svix on the Mac | US-005 | REQ-407 |
| Receive webhooks | Verify and store a delivered webhook | none | gap: out of scope |
| Onboard a partner | Sign up without an operator | none | gap: out of scope |

## Gaps

- Verify and store a delivered webhook: roadmap row 6 covers it, so `scope.md` lists it as out of scope.
- Sign up without an operator: the north star names no self sign-up, so `scope.md` lists it as out of scope.
