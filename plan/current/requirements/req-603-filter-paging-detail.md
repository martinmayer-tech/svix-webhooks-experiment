---
title: "Requirement: REQ-603 - Filter, paging, and detail"
summary: "The page filters the list by event type, loads the older page through the cursor, and shows one webhook payload."
status: "active"
version: "0.7.0"
---
# Requirement: REQ-603 - Filter, paging, and detail

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Source:** US-003
**Priority:** must-have

## User Story

As a partner, I filter by event type, load older webhooks, and open one, so that I find a given delivery.

## Functional Requirements

- The filter is a select with `All event types` first, then the 11 `eventTypes` from `/config.json` in their order.
- A change of filter reads the first page again with `eventType` set. `All event types` sends no `eventType`.
- The summary always covers the whole store. The filter does not change it.
- An **Older page** button shows while the last reply holds a `nextCursor`. It hides when `nextCursor` is null.
- **Older page** reads the next page with `cursor` and the same `eventType`. Its 20 rows replace the rows on show.
- Each row holds an **Open** button. It reads `GET /v1/webhooks/{id}` with the id in `encodeURIComponent`.
- The detail shows the webhook id and its `data` as indented JSON, from `JSON.stringify(data, null, 2)`, through `textContent`.

## Acceptance Criteria

- [ ] AC-1: Type filter
  - Given a receiver with `product.created`, `customer.created`, and `order.created` events
  - When the partner selects `customer.created`
  - Then every row shows `customer.created`, and the summary total stays the same
- [ ] AC-2: Older page through the cursor
  - Given a receiver with 25 events
  - When the partner clicks **Older page**
  - Then the table shows the 5 oldest events, newest first, and **Older page** hides
- [ ] AC-3: Open one webhook
  - Given the open page with one `product.created` event
  - When the partner clicks **Open** on its row
  - Then the detail shows the webhook id and its `data` as indented JSON, equal to the event sent

## Dependencies

- REQ-602 for the list.

## Tests

The page logic runs in a browser, and the unit suite covers the server only. Playwright system tests in `src/partner-site/tests/system/req-603-filter-paging-detail.spec.ts` cover each criterion.
