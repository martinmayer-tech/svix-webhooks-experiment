---
title: "Requirement: REQ-602 - Summary and list"
summary: "The page shows the BFF summary and the newest webhooks first, and reads both again on refresh."
status: "active"
version: "0.7.0"
---
# Requirement: REQ-602 - Summary and list

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I see a summary and the newest webhooks first, so that I know what arrived.

## Functional Requirements

- On load, the page reads `/config.json`. It then calls `GET /v1/summary` and `GET /v1/webhooks?limit=20` on the BFF.
- The page sends each BFF call with `credentials: 'omit'` and no auth header.
- The summary shows the `total`, one count for each event type in `byEventType`, and `lastReceivedAt`. With `lastReceivedAt` null, it shows `Never`.
- The list is a table with the columns Type, Resource, Action, Subject, and Received. It keeps the BFF order, newest first.
- Each row shows `eventType`, `resource`, `action`, `subjectId`, and `receivedAt`.
- The page writes every BFF value with `textContent` or `value`, never with `innerHTML`.
- A **Refresh** button reads the summary and the first page again. It keeps the selected event type.
- The page keeps no data between loads. It uses no cookie and no web storage.
- The page shows only the reply to its latest list request. It drops an older reply that arrives late.

## Acceptance Criteria

- [ ] AC-1: Summary
  - Given a receiver with two `product.created` events and one `order.status-changed` event
  - When the partner opens the page
  - Then the summary shows a total of 3, `product.created` 2, `order.status-changed` 1, and the newest receipt time
- [ ] AC-2: Newest first
  - Given a receiver with 25 events
  - When the partner opens the page
  - Then the table shows 20 rows, newest first, each with type, resource, action, subject, and receipt time
- [ ] AC-3: Refresh
  - Given the open page and one more event sent to the receiver after the load
  - When the partner clicks **Refresh**
  - Then the summary total rises by one and the new event is the first row

## Dependencies

- REQ-601 for the page, the script, and the config.
- The `partner-bff` contract at `src/partner-bff/openapi.yaml`.

## Tests

The page logic runs in a browser, and the unit suite covers the server only. Playwright system tests in `src/partner-site/tests/system/req-602-summary-and-list.spec.ts` cover each criterion.
