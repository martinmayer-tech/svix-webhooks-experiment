---
title: "Scope - Partner site"
summary: "In, out, and deferred boundaries for the partner site slice."
status: "active"
version: "0.7.0"
---
# Scope - Partner site

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Version:** 0.7.0

## In Scope

- A new `src/partner-site` Fastify service on port 3500, with its contract, manifest, and docs.
- One static page in `public/index.html` and one plain script in `public/app.js`, with no framework and no build step (ADR-0024).
- The page policy and `nosniff` on the site replies.
- `GET /config.json` with the BFF URL and the 11 event types from `api-events`.
- The summary, the newest-first list, the type filter, the older page, the detail, and the refresh control.
- The loading, empty, and error states.
- Unit tests for the site server.
- Playwright system tests in Chromium against a real receiver and BFF, fed by signed deliveries.
- A CI change only if the new system tests need one.
- A Mac run guide section for the site, with its guide test.
- Updates to the living docs.

## Out of Scope

- Live updates with no reload. The refresh control covers the need. The story map names it as a gap.
- User sign-in on the site or the BFF (ADR-0023). The story map names it as a gap.
- The full flow from `core-api` through Svix to the page. Roadmap row 9 builds it. The story map names it as a gap.
- Tracing. Roadmap row 8 adds it.
- Any browser besides Chromium in CI. The Mac guide covers Safari and Chrome.
- Changes to `partner-bff`, `partner-receiver`, `partner-portal`, and the other components.
- Any database or browser storage.

## Deferred

- Nothing deferred.
