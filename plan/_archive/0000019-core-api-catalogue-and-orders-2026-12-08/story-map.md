---
title: "Story Map - 0000019-core-api-catalogue-and-orders"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000019-core-api-catalogue-and-orders

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Manage the catalogue | Create, read, update, list, and delete a category | US-001 | REQ-001 |
| Manage the catalogue | Put a product in a category | US-002 | REQ-002 |
| Manage the catalogue | List the products in one category | US-002 | REQ-002 |
| Manage customers | Create, read, update, list, and delete a customer | US-003 | REQ-003 |
| Take orders | Place an order for a customer | US-004 | REQ-004 |
| Take orders | Read an order and list a customer's orders | US-004 | REQ-004 |
| Take orders | Move an order through its statuses | US-004 | REQ-005 |
| Keep data consistent | Get a clear error for a missing reference or an orphaning delete | US-005 | REQ-006 |
| Access the API | Call every new route with an API key, and read it in the served contract | US-005 | REQ-007 |
| Take orders | Place an order fast enough for an interactive client | US-004 | REQ-008 |
| Take orders | Pay for an order or reserve stock | none | gap: out of scope |
| Manage the catalogue | Nest categories under a parent | none | gap: out of scope |

## Gaps

- Pay for an order or reserve stock: the brief neither states nor implies it, so `scope.md` lists it as out of scope. The north star needs only order events, so the roadmap gets no row.
- Nest categories under a parent: the brief names flat categories, so `scope.md` lists it as out of scope. The north star doesn't need it, so the roadmap gets no row.
