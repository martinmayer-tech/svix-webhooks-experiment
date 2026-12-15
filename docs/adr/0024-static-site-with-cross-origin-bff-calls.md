---
title: "ADR 0024: Static site page with direct cross-origin BFF calls"
summary: "partner-site serves one static page and one plain script from Fastify. The browser calls partner-bff across origins under a page policy that allows only the site and the BFF origin."
status: "accepted"
component: "partner-site"
version: "0.7.0"
---
# ADR-0024 - Static site page with direct cross-origin BFF calls

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Component:** partner-site
**Decided by:** agent
**File:** `docs/adr/0024-static-site-with-cross-origin-bff-calls.md`
**Date:** 2026-12-15T03:23:55Z

## Context

The north star asks for a website per partner. Row 6 built `partner-bff`, which serves webhook views and a summary. The BFF allows one CORS origin through `BFF_ALLOWED_ORIGIN` and holds the read token server-side (ADR-0023). The stack is TypeScript on Fastify 5 (ADR-0002). `partner-portal` already serves a static page and a plain script with `default-src 'self'`. Event payloads hold fake customer names and emails, so the page must show them without running markup.

## Decision

- `partner-site` is a Fastify service on port 3500 that binds to `127.0.0.1` by default.
- It serves `public/index.html` at `/` and `public/app.js` at `/app.js`. The page uses no framework and no build step.
- It serves `GET /config.json` with the BFF origin from `SITE_BFF_URL` and the 11 `EVENT_TYPES` from `api-events`.
- The script in the browser calls the BFF directly across origins. It sends no credentials. The BFF names the site origin in `BFF_ALLOWED_ORIGIN`.
- `/` and `/app.js` carry the page policy `default-src 'self'; connect-src 'self' {bff-origin}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`.
- Every reply from a site route carries `x-content-type-options: nosniff`. Fastify answers a malformed URL itself, without it (security report S-006, backlog 0000043).
- The script writes each BFF value with `textContent` or `value`, never with `innerHTML`.
- The terms page policy, site config, older page, and status line are new. `plan/_archive/0000041-partner-site-2026-12-15/domain-glossary.md` defines each.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Same-origin proxy through the site | No CORS. The page policy needs only `'self'` | The site would copy every BFF route and its errors. A second hop adds latency to each call | The BFF already exists to serve a site and already allows one origin (ADR-0023) |
| A frontend framework with a build step | Components and state handling for a larger app | A new dependency, a build step in CI, and a bundle to serve. Larger supply chain | One page with three parts does not need it. The stack declares no frontend framework |
| Static page with direct BFF calls | Matches the portal pattern. No new dependency. The site holds no secret and no route logic | Needs CORS and a page policy that names the BFF origin. `SITE_BFF_URL` and `BFF_ALLOWED_ORIGIN` must match | Chosen |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-site | New service that serves the page, the script, and the config |
| partner-bff | No code change. Each deployment sets `BFF_ALLOWED_ORIGIN` to the site origin |

## Consequences

**Positive:**
- The site adds no new dependency and no build step.
- The page holds no secret. The BFF keeps the read token server-side.
- The page policy blocks inline script, so markup in a payload can't run even if a later change writes a value with `innerHTML`.

**Negative:**
- Two settings must match: `SITE_BFF_URL` on the site and `BFF_ALLOWED_ORIGIN` on the BFF.
- Page logic runs only in a browser, so Vitest covers the server alone. Playwright covers the page.

**Risks:**
- Chromium may not apply `connect-src` to a cross-origin `fetch` as assumed. The page policy would then need another rule.
- An operator binds the site beyond loopback. The service docs mark loopback as the only safe bind in this row.

## Related ADRs

- ADR-0002 - depends-on
- ADR-0020 - depends-on
- ADR-0023 - depends-on
