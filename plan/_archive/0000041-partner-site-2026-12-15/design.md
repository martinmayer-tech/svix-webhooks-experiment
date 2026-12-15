# Design - 0000041-partner-site

## Feature
- Problem: a partner has a receiver and a BFF, but no page shows the partner which webhooks arrived.
- Adoption mode: standard-iterative. Signal: six components in `src/` beside six archives.
- Feature ID: 0000041-partner-site
- Version: 0.7.0, a minor bump from 0.6.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a partner, I start the site with my BFF address, so that the page reads only my BFF.
  - US-002: As a partner, I see a summary and the newest webhooks first, so that I know what arrived.
  - US-003: As a partner, I filter by event type, load older webhooks, and open one, so that I find a given delivery.
  - US-004: As a partner, I see a plain message when no webhook exists or the BFF fails, so that I know the state.
  - US-005: As a partner, I rely on Playwright tests against a real receiver and BFF, so that the page is proven end to end.
  - US-006: As a partner, I open the site from the Mac guide, so that the cloud gaps get checked.
- Acceptance criteria confirmed: 9 (AC-1 to AC-9 in `feature-brief.md`)
- Constraints: no database besides Svix's. The page keeps no data. The BFF allows one CORS origin, so each site serves one partner.
- Integrations: the `partner-bff` contract at `src/partner-bff/openapi.yaml`, and `EVENT_TYPES` from `api-events`.

## Architecture Layer
- Latency target: the page lists 20 of 1000 stored events at p95 under 1 s over 20 Chromium loads, from navigation to the rendered list.
- Availability target: not constrained. The system is a local proof.
- Scalability target: one page per partner. Each list call reads at most 20 webhooks.
- Security:
  - Site auth: none. The site binds to loopback by default, like the BFF (ADR-0023). It holds no token.
  - The page writes every event value with `textContent` or `value`, never with `innerHTML`. Markup in a payload shows as text.
  - Page policy on `/` and `/app.js`: `default-src 'self'; connect-src 'self' {bff-origin}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`.
  - Every reply sends `x-content-type-options: nosniff`.
  - The page sends no credentials to the BFF. The BFF holds the read token server-side.
  - Logs hold the method, route, and status code only.
  - Data class: event payloads are internal. The site handles no secret.
- Data privacy: event payloads hold fake customer names and emails. The page shows them and stores none.
- Observability: Fastify request logs. Row 8 adds tracing.
- Cost boundary: one summary call and one list call per page load.

## Engineering Layer
- Stack: no change from ADR-0002 and ADR-0006. TypeScript on Node 22 with Fastify 5 for the service. One static HTML page and one plain JavaScript file, with no framework and no build step. No database, ORM, or IaC. Playwright 1.63.0 with Chromium. CI on GitHub Actions. Build target: local.
- Components:
  - `partner-site` at `src/partner-site/`: a Fastify service on port 3500. It serves the page, its script, and its config.
  - `partner-bff`, `partner-receiver`, `api-events`, and the rest: no change.
- Dependency order: `api-events` before `partner-site`. The site runs against a running `partner-bff`.
- Data ownership: `partner-site` owns no data. The page reads webhooks through the BFF.
- Site routes:

| Method and path | Caller | Result |
|-----------------|--------|--------|
| `GET /health` | anyone | 200 `{ "status": "ok" }` |
| `GET /openapi.yaml` | anyone | The contract |
| `GET /` | a browser | The page, with the page policy |
| `GET /app.js` | a browser | The script, with the page policy |
| `GET /config.json` | the page | 200 `{ "bffUrl", "eventTypes" }` |

- Page parts:
  - Summary: the total, a count per event type with an event, and the last receipt time, or `Never`.
  - Filter: a select with `All event types` and the 11 event types from `config.json`.
  - List: a table of type, resource, action, subject, and receipt time, newest first. 20 rows a page.
  - Older page: a button that loads the next page with `nextCursor`. It hides when `nextCursor` is null.
  - Detail: opening a row reads `GET /v1/webhooks/{id}` and shows the payload as indented JSON.
  - Refresh: a button that reads the summary and the first page again.
  - States: `Loading webhooks.` while a call runs. `No webhooks yet.` for an empty list. `The webhook service is not reachable.` for a BFF error or a network failure. An error clears the rows and the summary.
- Site settings:

| Variable | Values | Default |
|----------|--------|---------|
| `SITE_BFF_URL` | an `http` or `https` URL with no path, query, or credentials | required |
| `PORT` and `HOST` | a port and an address | `3500` and `127.0.0.1` |

- Errors use the `core-api` envelope: `{ "error": { "code", "message", "details" } }`. An unknown route gets 404.
- Deployment: one site process per partner beside its BFF. The BFF runs with `BFF_ALLOWED_ORIGIN` set to the site origin.
- Tests: Vitest for settings, routes, and headers. Playwright system tests start a receiver, a BFF, and the site, then feed events with signed deliveries straight to the receiver.
- API versioning: the site serves a page and no versioned API.

## Component Paths
- src/partner-site/
- src/README.md
- docs/
- .github/workflows/
- product.yml
- package.json
- package-lock.json

## Scope
- In: the site service with its page, contract, docs, and unit tests. Playwright tests against a real receiver and BFF. The CI change, if any, and the Mac guide steps.
- Out: the full Svix flow in a browser (row 9), tracing (row 8), sign-in on the site or BFF, and live updates.
- Deferred: nothing deferred.

## Assumptions
- Chromium applies `connect-src` to a cross-origin `fetch`. Impact if wrong: the page policy needs another rule.
- The BFF list and summary replies hold all that the page shows. Impact if wrong: the BFF contract needs a change.

## Risks
- Markup in a payload runs as script in the page. Likelihood low, impact high. The page uses `textContent` only, and a Playwright test sends markup.
- The BFF origin and the site origin drift apart, so CORS blocks the page. Likelihood medium, impact medium. The tests and the guide set both from one value.
- A Playwright test flakes on timing. Likelihood medium, impact low. Tests wait on page state, never on a fixed sleep.
- Port 3500 clashes with another local service. Likelihood low, impact low. `PORT` overrides it.

## Dependencies
- Upstream: `partner-bff` and `partner-receiver` from row 6, and `api-events`.
- Downstream: row 8 traces the site. Row 9 drives the full flow through the page.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-601 - site-settings-and-headers | ravintio-implement | Start-up settings, routes, and the page policy need unit tests |
| REQ-602 - summary-and-list | ravintio-implement | Page rendering from the BFF replies |
| REQ-603 - filter-paging-detail | ravintio-implement | Page controls over the BFF query and detail route |
| REQ-604 - empty-and-error-states | ravintio-implement | Page states for an empty store and a BFF failure |
| REQ-605 - system-site-flow | ravintio-implement | Playwright in Chromium against a real receiver and BFF |
| REQ-606 - mac-site-check | ravintio-implement | A doc update with a guide test |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 15 DEC 2026 @ 03:17 AM UTC
