---
title: "Risk Register - Partner site"
summary: "Risks specific to the partner site slice."
status: "active"
version: "0.7.0"
---
# Risk Register - Partner site

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Version:** 0.7.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | Markup in an event value runs as script in the page | low | high | The page writes values with `textContent` or `value` only. The page policy blocks inline script. REQ-605 AC-2 sends markup | open |
| R-002 | security | A read token or signing secret reaches the page | low | high | The site holds no secret, and the page sends no credentials. REQ-605 AC-1 scans the site replies and the page requests | open |
| R-003 | operational | `SITE_BFF_URL` and `BFF_ALLOWED_ORIGIN` drift apart, so CORS blocks every page call | medium | medium | The tests and the guide set both from one value. The page shows the error state on a CORS refusal (REQ-604) | open |
| R-004 | technical | A Playwright test fails on timing alone | medium | low | Tests wait on page state, never on a fixed sleep. Each spec starts its own receiver and BFF | open |
| R-005 | operational | Port 3500 clashes with another local service | low | low | `PORT` overrides it. System tests run with one worker | open |
| R-006 | technical | A stale reply overwrites a newer one after fast filter or refresh clicks | medium | low | The page drops a reply whose request is no longer the latest | open |
| R-007 | security | An operator binds the site beyond loopback and exposes the page to the network | low | medium | `HOST` defaults to `127.0.0.1`. The service docs mark loopback as the only safe bind, as ADR-0023 does for the BFF | open |
| R-008 | technical | Filling 1000 events through signed deliveries makes the load spec slow | medium | low | The spec sends deliveries in parallel batches and measures only the 20 page loads | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | Chromium applies `connect-src` to a cross-origin `fetch` | medium | The page policy needs another rule. ADR-0024 records the change | open |
| A-002 | The BFF list and summary replies hold all that the page shows | medium | The BFF contract needs a change, which the brief rules out for this row | open |
| A-003 | The `npm run test:system` step in `ci.yml` runs the new specs with no new step, since they need no Svix server | medium | U3 adds a step to `ci.yml` and records the change | open |
