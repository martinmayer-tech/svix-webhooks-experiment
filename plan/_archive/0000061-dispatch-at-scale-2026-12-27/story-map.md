---
title: "Story Map - 0000061-dispatch-at-scale"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000061-dispatch-at-scale

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Set up the dispatcher | Choose the calls in flight | US-001 | REQ-2001 |
| Plan growth | Read the partner count and rate that keep the target | US-002 | REQ-2002 |
| Plan growth | Measure another count on another machine | US-002 | REQ-2002 |
| Test | Run a suite again on the same Svix server | US-003 | REQ-2003 |
| Grow past one process | Send more than one batch at a time | none | gap: out of scope |

## Gaps

- More than one batch at a time: `scope.md` defers it.
