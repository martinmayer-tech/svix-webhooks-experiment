---
title: "Requirement: REQ-405 - Portal page"
summary: "One web page lets a partner sign in, register, list, and delete endpoints."
status: "active"
version: "0.5.0"
---
# Requirement: REQ-405 - Portal page

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Source:** US-005
**Priority:** must-have

## User Story

As a partner, I use a web page for these tasks, so that I need no API client.

## Functional Requirements

- `GET /` serves one HTML page. `GET /app.js` serves its script. Neither needs a token.
- The page asks for the partner token and keeps it in page memory only. It never writes it to storage or a cookie.
- After sign-in, the page lists endpoints and shows a form with URL, event types, and auth type fields.
- The form shows only the fields that the chosen auth type needs.
- Each listed endpoint has a delete button.
- The page shows the error message from a 400 or 401 reply.
- The page sets text with `textContent`, never `innerHTML`.
- Both routes send `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'` and `X-Content-Type-Options: nosniff`.

## Acceptance Criteria

- [ ] AC-1: Page headers
  - Given a running portal
  - When a client calls `GET /` and `GET /app.js`
  - Then both replies are 200 with the policy and `nosniff` headers
- [ ] AC-2: Browser flow
  - Given a partner token
  - When a browser signs in, registers a Bearer endpoint, and deletes it
  - Then the list shows the endpoint after the create and no endpoint after the delete
- [ ] AC-3: Bad token message
  - Given a wrong token
  - When the browser signs in
  - Then the page shows the 401 message and no list

## Dependencies

- REQ-403 and REQ-404 for the routes.
