---
title: "Story Map - 0000058-bff-sign-in"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000058-bff-sign-in

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Set up a BFF | Set the sign-in token and the host names, and see a bad value stop the start | US-001, US-002 | REQ-1702 |
| Read webhooks | Open the site and sign in | US-003 | REQ-1703 |
| Read webhooks | See the summary, the rows, and a payload | US-001 | REQ-1701, REQ-1703 |
| Read webhooks | Sign out | US-003 | REQ-1703 |
| Guess a token | Send wrong tokens and get refused after 20 | US-001 | REQ-1701 |
| Attack a browser | Point a hostile name at the BFF and get refused | US-002 | REQ-1702 |
| Manage people | Give each person their own sign-in | none | gap: out of scope |

## Gaps

- Give each person their own sign-in: named users need a user store or an identity provider. `scope.md` lists it.
