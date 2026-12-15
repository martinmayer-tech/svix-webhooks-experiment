---
title: "Requirement: REQ-605 - System site flow"
summary: "Playwright drives the page in Chromium against a real receiver and BFF, checks markup shows as text, and measures the page load target."
status: "active"
version: "0.7.0"
---
# Requirement: REQ-605 - System site flow

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Source:** US-005
**Priority:** must-have

## User Story

As a partner, I rely on Playwright tests against a real receiver and BFF, so that the page is proven end to end.

## Functional Requirements

- The tests live in `src/partner-site/tests/system/`. `src/partner-site/playwright.config.ts` runs them in Chromium with one worker.
- Each spec file starts with the requirement id, such as `req-605-system-site-flow.spec.ts`. The REQ-602 to REQ-604 specs share this set-up.
- The config starts the site on port 3500 with `SITE_BFF_URL` `http://127.0.0.1:3400`.
- Each spec starts its own `partner-receiver` on port 3300 and `partner-bff` on port 3400, so each spec starts with an empty store. It stops both at the end.
- The receiver runs with auth type `none`, a fresh `whsec_` signing secret, and a fresh read token.
- The BFF runs with `BFF_ALLOWED_ORIGIN` `http://127.0.0.1:3500`.
- The tests send signed deliveries straight to the receiver. They sign with `node:crypto` in the Svix `v1` scheme. Each event matches its `api-events` schema.
- The tests need no Svix server. They wait on page state, never on a fixed sleep.
- The page load time runs from the start of `page.goto` to 20 rendered rows.

## Acceptance Criteria

- [ ] AC-1: Real services in Chromium
  - Given a running receiver, BFF, and site
  - When the test sends three signed deliveries and opens the page in Chromium
  - Then the table lists the three events, newest first
  - And no page request to the BFF carries an `authorization` or `cookie` header, and no site reply holds the read token or signing secret
  - And the load makes one summary call and one list call to the BFF
- [ ] AC-2: Markup shows as text
  - Given a stored `customer.created` event whose `name` is `<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>`
  - When the partner opens the page and opens that webhook
  - Then the detail shows the markup as literal text, the page holds no `img` or `script` element from it, and `window.__xss` stays undefined
- [ ] AC-3: Page load target
  - Given a receiver with 1000 stored events
  - When the test loads the page 20 times in Chromium
  - Then the p95 time from navigation to 20 rendered rows is under 1 s

## Dependencies

- REQ-601 to REQ-604.
- `partner-receiver` and `partner-bff` from row 6. `api-events` for the event schemas.
