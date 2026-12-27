---
title: "Story Map - 0000062-portal-endpoint-safety"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000062-portal-endpoint-safety

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Register an endpoint | Check the host | US-001 | REQ-2101 |
| Register an endpoint | Check the text and the header name | US-002 | REQ-2102 |
| Register an endpoint | Undo a lost create | US-005 | REQ-2105 |
| Watch endpoints | See a disabled one | US-004 | REQ-2104 |
| Watch endpoints | Enable one again | none | gap: out of scope |
| Hold a token | Reissue it | US-003 | REQ-2103 |
| Hold a token | Receive it with no cached copy | US-006 | REQ-2106 |
| Run the services | Read the logs | US-007 | REQ-2107 |

## Gaps

- Enable one again: `scope.md` leaves it out.
