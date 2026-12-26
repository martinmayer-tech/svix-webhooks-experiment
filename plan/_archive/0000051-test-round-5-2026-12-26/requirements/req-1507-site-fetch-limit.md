---
title: "Requirement: REQ-1507 - Site fetch limit"
summary: "Each fetch of the site page ends after 10 s with no reply, and the page then shows its fixed error text."
status: "active"
version: "0.14.0"
---
# Requirement: REQ-1507 - Site fetch limit

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Source:** US-007
**Priority:** must-have

## User Story

As a partner, I see an error text when the page gets no reply in 10 s, so that I know to try again.

## Functional Requirements

- This requirement closes the site wait of backlog 0000055.
- `readJson` in `public/app.js` gives each fetch an `AbortController` signal and a 10 s timer. The limit covers the reply body as well.
- It clears the timer when the reply ends or fails.
- An aborted fetch throws, so the page shows `The webhook service is not reachable.` through the present error path.
- The limit covers `/config.json`, the summary, each list page, and a webhook detail.
- A request that is no longer the latest still changes nothing on the page (REQ-1404).
- A failed summary or detail call changes nothing once a newer list request has started. A failure of a current request still shows the error text.
- **Refresh** starts new requests after a timeout, as after any other error. It first retries `/config.json` if no load of it has succeeded.
- A click during a config load starts no second load.
- The page policy and the page text do not change.
- The test lives at `src/partner-site/tests/unit/test-req-1507-site-fetch-limit.test.ts`. It runs the page in `node:vm` with a fake clock.

## Acceptance Criteria

- [ ] AC-1: A held fetch shows the error text
  - Given a loaded page and a fake `fetch` that holds each reply until its signal aborts
  - When 10 s pass after **Refresh**
  - Then the status reads `The webhook service is not reachable.` with no rows
  - And at 9.9 s it still reads `Loading webhooks.`
  - And a summary or detail that fails after a newer list request leaves that list on show
- [ ] AC-2: A stalled body and a stalled config end too
  - Given a fake `fetch` whose reply arrives but whose body never ends
  - When 10 s pass, for `/config.json` and for the list
  - Then the page shows the same error text
  - And **Refresh** loads the config again and then the page
- [ ] AC-3: A reply in time leaves no timer
  - Given replies that arrive at 9 s
  - When 10 more seconds pass
  - Then the rows stay on show, and no timer is open

## Dependencies

- REQ-604 and REQ-1404 for the error state and the late replies.
