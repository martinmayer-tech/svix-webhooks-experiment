---
title: "Story Map - 0000002-platform-skeleton"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000002-platform-skeleton

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Set up the workspace | Install dependencies with `npm ci` | US-001 | REQ-001 |
| Set up the workspace | Run lint, type check, and unit tests from the root | US-001 | REQ-001 |
| Identify the product | Read the product id from `product.yml` | US-002 | REQ-002 |
| Run the local stack | Write `.env` with a random Svix JWT secret | US-003 | REQ-003 |
| Run the local stack | Start every service and wait for health | US-003 | REQ-003 |
| Run the local stack | Stop the stack | US-003 | REQ-003 |
| Instrument a service | Create a JSON logger | US-004 | REQ-004 |
| Instrument a service | Start and stop tracing to Jaeger | US-004 | REQ-004 |
| Review a pull request | See lint, type check, and unit test results | US-005 | REQ-005 |
| Review a pull request | See the stack health result | US-005 | REQ-005 |
| Release the product | Publish a container image | none | gap: out of scope |

## Gaps

- Publish a container image: no service exists yet, and the brief names no release target, so it is out of scope.
