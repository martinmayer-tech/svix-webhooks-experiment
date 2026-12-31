---
title: "Story Map - 0000066-hosted-on-aws"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000066-hosted-on-aws

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Package | Build each service | US-001 | REQ-2501 |
| Package | Make each image | US-002 | REQ-2502 |
| Host | Put a load balancer in front | US-003 | REQ-2503 |
| Host | Create the AWS resources | none | gap: row 26 |
| Prove it | Run the whole system from images | US-004 | REQ-2504 |

## Gaps

- Create the AWS resources: `scope.md` defers it to row 26.
