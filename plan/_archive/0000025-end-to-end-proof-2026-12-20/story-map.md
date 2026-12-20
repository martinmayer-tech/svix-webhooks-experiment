---
title: "Story Map - 0000025-end-to-end-proof"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000025-end-to-end-proof

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Start the chain | Start fake AWS, the six services, four receivers, and four BFFs on their own ports | US-001 | REQ-901 |
| Register endpoints | Create a partner through the operator API and sign in to the portal page | US-001 | REQ-901 |
| Register endpoints | Register four endpoints in the portal page, one per auth type | US-001 | REQ-901 |
| Drive the writes | Make `core-api` writes that emit all 11 event types | US-001 | REQ-901 |
| Read the events | Read one event per type through each of the four BFFs | US-001 | REQ-901 |
| Read the events | See the 11 rows and the order detail in the site in Chromium | US-001 | REQ-901 |
| Clean up | Delete the run's Svix application and stop every process by its pid | US-001 | REQ-901 |
| Break one path | Delete the API key endpoint in the portal page and see a later write reach the other three receivers | US-002 | REQ-902 |
| Break one path | Stop the Basic receiver and see a later write reach the None and Bearer receivers in time | US-002 | REQ-902 |
| Break one path | Send a write that `core-api` rejects with 400 and see no event reach any BFF | US-002 | REQ-902 |
| Time the flow | Measure 20 writes from the `core-api` reply to the event in four BFF reads | US-003 | REQ-903 |
| Time the flow | Scan each page, BFF reply, and service log for every secret the run made | US-003 | REQ-903 |
| Plan the Mac run | Read one table that maps each north-star item to its cloud specs and its Mac check | US-004 | REQ-904 |
| Plan the Mac run | See a unit test fail when a check section or a north-star item has no row | US-004 | REQ-904 |
| Time the flow | Check trace spans across the full flow | none | gap: out of scope |
| Start the chain | Run the full flow against real AWS in CI | none | gap: out of scope |
| Break one path | Fix a service bug that a fault spec finds | none | gap: out of scope |

## Gaps

- Check trace spans across the full flow: REQ-805 proves the trace path through a real collector. The brief keeps tracing off here. `scope.md` lists it.
- Run the full flow against real AWS in CI: CI holds no AWS credential (ADR-0028). The Mac guide covers AWS. `scope.md` lists it.
- Fix a service bug that a fault spec finds: the brief forbids service changes. A finding goes to the backlog or a test round (ADR-0016). `scope.md` lists it.
- The roadmap gains no candidate row. The test rounds in ADR-0016 already take service fixes.
