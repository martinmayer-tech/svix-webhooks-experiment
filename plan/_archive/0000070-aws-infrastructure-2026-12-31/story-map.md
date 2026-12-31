---
title: "Story Map - 0000070-aws-infrastructure"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000070-aws-infrastructure

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Prepare | Make the secrets | US-004 | REQ-2604 |
| Prepare | Create the image registry | US-001 | REQ-2602 |
| Run | Create the system | US-001 | REQ-2602 |
| Run | Start each container with a certificate | US-002 | REQ-2601 |
| Run | Create a partner | US-001 | REQ-2602 |
| Prove it | Run the described containers on local stand-ins | US-003 | REQ-2603 |
| Watch it | Get an alarm | none | gap: row 27 |

## Gaps

- Get an alarm: `scope.md` defers it to row 27.
