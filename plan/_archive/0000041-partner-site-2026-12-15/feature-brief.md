---
title: "Feature Brief - Partner site"
summary: "A per-partner website shows the webhooks that the partner BFF serves."
status: "approved"
version: "0.7.0"
---
# Feature Brief - Partner site

**Feature ID:** 0000041-partner-site

> The agent drafted this brief from roadmap row 7 and `plan/north-star.md`.

## Business Goal

The north star asks for a BFF service, a website, and a receiving API for each partner. Row 6 built the receiver and the BFF. No page yet shows a partner what arrived. This row proves that a partner can see its webhooks in a browser, with Playwright tests.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Site settings and headers | As a partner, I start the site with my BFF address, so that the page reads only my BFF | must-have | 1 |
| Summary and list | As a partner, I see a summary and the newest webhooks first, so that I know what arrived | must-have | 1 |
| Filter, paging, and detail | As a partner, I filter by event type, load older webhooks, and open one, so that I find a given delivery | must-have | 1 |
| Empty and error states | As a partner, I see a plain message when no webhook exists or the BFF fails, so that I know the state | must-have | 1 |
| Browser tests | As a partner, I rely on Playwright tests against a real receiver and BFF, so that the page is proven end to end | must-have | 1 |
| Mac check | As a partner, I open the site from the Mac guide, so that the cloud gaps get checked | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All six | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `partner-site` | microservice | new | Serves one static page, its script, and its config. The page reads the BFF from the browser |
| `partner-bff` | microservice | existing | Serves webhook views to the page. No change |
| `partner-receiver` | microservice | existing | Keeps the events that the BFF reads. No change |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| None new | - | The page reads events through the BFF and keeps nothing |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| A browser | `partner-site` | HTTP | `GET /`, `GET /app.js`, and `GET /config.json` |
| The page in a browser | `partner-bff` | REST, cross-origin | `GET /v1/webhooks`, `GET /v1/webhooks/{id}`, and `GET /v1/summary`, allowed by `BFF_ALLOWED_ORIGIN` |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript for the service, plain JavaScript for the page |
| Runtime | Node 22 |
| Framework | Fastify 5 |
| Frontend | one static HTML page and one script, with no framework and no build step |
| Database | none |
| ORM | none |
| Testing | Vitest and Playwright with Chromium |
| IaC | none |
| Cloud | none in this row |
| Compute | local Node processes |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- The `partner-site` service, its page, its contract, and its docs.
- Unit tests, and Playwright tests against a real receiver and BFF.
- The CI change, if any, and the Mac guide section.

### Out of Scope
- The full Svix flow in a browser. Row 9 builds it.
- Tracing. Row 8 adds it.
- User sign-in on the site or the BFF (ADR-0023).
- Live updates. The partner reloads or uses the refresh control.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Page load | p95 under 1 s from navigation to a list of 20 | 20 Chromium loads with 1000 events stored |
| Security | No script runs from event data. No token reaches the page | A Playwright test with markup in a payload, and a check of every page reply |

## Constraints and Assumptions

### Constraints
- No database besides Svix's. The page keeps no data.
- The BFF allows one CORS origin, so each site serves one partner (ADR-0020, ADR-0023).

### Assumptions
- Chromium honours `connect-src` for a `fetch` to another origin. Impact if wrong: the page policy needs a wider rule.
- The BFF list and summary replies hold all that the page shows. Impact if wrong: the BFF contract needs a change.

## Scenario Paths

**Happy path:** A partner opens the site. The page reads the summary and the newest 20 webhooks from the BFF. The partner filters, pages, and opens one webhook to see its payload.

**First-run path:** The receiver holds no event. The page shows `No webhooks yet.` and a summary of zero.

**Error / sad path:** The BFF fails or is down. The page shows `The webhook service is not reachable.` and no stale rows. A reload after recovery shows the list.

**Cross-session continuity:** The page keeps no state. A reload reads the BFF again. A receiver restart empties the list, as row 6 set.

## Acceptance Criteria

- [ ] AC-1: A missing or bad `SITE_BFF_URL` stops the start with exit code 1 and names the variable. `GET /health` returns 200.
- [ ] AC-2: The page and script carry a policy that allows `connect-src` to the site and the BFF origin only, plus `frame-ancestors 'none'` and `nosniff`. `GET /config.json` returns the BFF URL.
- [ ] AC-3: The page shows the total, a count per event type, and the last receipt time. It lists webhooks newest first with type, resource, action, subject, and receipt time.
- [ ] AC-4: A type filter lists only that type. An older-page control loads the next page through the cursor. Opening a row shows its payload.
- [ ] AC-5: An empty store shows `No webhooks yet.`. A BFF failure shows `The webhook service is not reachable.` and no rows.
- [ ] AC-6: Markup in an event value shows as text, and no script from it runs.
- [ ] AC-7: Playwright tests drive the page in Chromium against a real receiver and BFF.
- [ ] AC-8: The page lists 20 of 1000 stored events at p95 under 1 s over 20 loads.
- [ ] AC-9: `docs/mac-run-guide.md` lists the site check for the Mac.
