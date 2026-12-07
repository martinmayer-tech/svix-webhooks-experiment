---
title: "Story Map - 0000018-walking-skeleton"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000018-walking-skeleton

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Manage products | Create, read, update, and delete a product | US-001 | REQ-001 |
| Manage products | List products a page at a time | US-001 | REQ-002 |
| Manage products | Get a clear error for a bad request | US-001 | REQ-003 |
| Access the API | Call with an API key | US-003 | REQ-004 |
| Build a client | Read the served contract | US-002 | REQ-005 |
| Maintain the system | See every PR tested in CI | US-004 | REQ-006 |
| Maintain the system | Know which checks run only on the Mac | US-004 | REQ-007 |
| Manage products | Search or sort products | none | gap: out of scope |

## Gaps

- Search or sort products: the brief neither states nor implies it, so `scope.md` lists it as out of scope. It doesn't serve the north star, so the roadmap gets no row.
