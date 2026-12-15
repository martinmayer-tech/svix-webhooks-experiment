---
title: "Story Map - 0000041-partner-site"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000041-partner-site

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Run the site | Start the site with a BFF address, with a clear error for a bad one | US-001 | REQ-601 |
| Run the site | Check the site is alive at `/health` | US-001 | REQ-601 |
| Run the site | Get the page and script with the page policy, and the config with the BFF address | US-001 | REQ-601 |
| See what arrived | Read the total, the count per event type, and the last receipt time | US-002 | REQ-602 |
| See what arrived | List the newest 20 webhooks with type, resource, action, subject, and receipt time | US-002 | REQ-602 |
| See what arrived | Read the summary and the first page again with the refresh control | US-002 | REQ-602 |
| Find one delivery | Filter the list by one event type | US-003 | REQ-603 |
| Find one delivery | Load the older page through the cursor | US-003 | REQ-603 |
| Find one delivery | Open one webhook and read its payload | US-003 | REQ-603 |
| Know the state | See `No webhooks yet.` for an empty store | US-004 | REQ-604 |
| Know the state | See `The webhook service is not reachable.` and no rows when the BFF fails | US-004 | REQ-604 |
| Prove the page | Drive the page in Chromium against a real receiver and BFF | US-005 | REQ-605 |
| Prove the page | See markup in an event value as text, with no script run | US-005 | REQ-605 |
| Prove the page | Meet the page load target with 1000 events stored | US-005 | REQ-605 |
| Prove the page | Check the site against Compose Svix in a Mac browser | US-006 | REQ-606 |
| See what arrived | See new webhooks appear with no reload | none | gap: out of scope |
| Run the site | Sign in to the site as a partner user | none | gap: out of scope |
| Prove the page | Drive the full flow from `core-api` to the page | none | gap: out of scope |

## Gaps

- See new webhooks appear with no reload: the brief puts live updates out of scope, so `scope.md` lists it. The refresh control covers the need.
- Sign in to the site as a partner user: the brief puts sign-in out of scope (ADR-0023), so `scope.md` lists it.
- Drive the full flow from `core-api` to the page: roadmap row 9 holds it, so `scope.md` lists it.
- The roadmap gains no candidate row. Row 9 holds the full flow. Live updates and sign-in serve no north-star line yet.
