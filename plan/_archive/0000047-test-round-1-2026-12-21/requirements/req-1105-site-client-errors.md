---
title: "Requirement: REQ-1105 - Site client errors"
summary: "The site answers 404 NOT_FOUND for any framework client error, so a bad body never logs as a fault."
status: "active"
version: "0.10.0"
---
# Requirement: REQ-1105 - Site client errors

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000047-test-round-1
**Source:** US-005
**Priority:** must-have

## User Story

As an operator, I see a 404 for a bad request to the site, so that the logs show real faults only.

## Functional Requirements

- This requirement fixes probe finding B5.
- The error handler in `src/partner-site/src/app.ts` maps any framework error with a status from 400 to 499 to 404 `NOT_FOUND`. The body uses the `core-api` error envelope and the message "The route does not exist.".
- The site contract lists only 404 as an error reply, so the site answers no 400. The site takes no request body on any route.
- A client error logs no line at error level. The request log line keeps the method, route, and status code, as REQ-601 sets.
- Any other fault still gets 500 `INTERNAL_ERROR`, and its error line names the error type only.
- Every reply keeps `x-content-type-options: nosniff`.
- P3 rework: a path with a broken percent code, such as `/%E0%A4%A`, reaches the `frameworkErrors` option, not the error handler. It also gets 404 `NOT_FOUND` with nosniff and no error line.
- The unit test lives at `src/partner-site/tests/unit/test-req-1105-site-client-errors.test.ts`.

## Acceptance Criteria

- [ ] AC-1: A malformed JSON body gets 404
  - Given a site with `SITE_BFF_URL` `http://127.0.0.1:3400`
  - When a client sends `POST` to `/`, `/health`, `/config.json`, and `/nope` with `content-type: application/json` and the body `{bad`
  - Then each reply is 404 with code `NOT_FOUND`, and each carries `x-content-type-options: nosniff`
- [ ] AC-2: An empty JSON body gets 404
  - Given the same site
  - When a client sends `POST /` and `POST /app.js` with `content-type: application/json` and no body
  - Then each reply is 404 with code `NOT_FOUND`, never 500
- [ ] AC-3: A client error logs no fault
  - Given a site with a captured log stream
  - When the requests from AC-1 and AC-2 run
  - Then the stream holds no line at error level, and no `request failed` line

## Dependencies

- REQ-601 for the error envelope, the unknown-route 404, and the request log.
- ADR-0024 for the static site.
