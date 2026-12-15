---
title: "Requirement: REQ-601 - Site settings and headers"
summary: "The site reads its BFF address with a clear start error, and serves the page, script, and config under the page policy."
status: "active"
version: "0.7.0"
---
# Requirement: REQ-601 - Site settings and headers

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Source:** US-001
**Priority:** must-have

## User Story

As a partner, I start the site with my BFF address, so that the page reads only my BFF.

## Functional Requirements

- `loadSettings(env)` in `src/partner-site/src/settings.ts` reads `SITE_BFF_URL`, `PORT`, and `HOST`.
- `SITE_BFF_URL` must be an absolute `http` or `https` URL. It may end in `/`, but it holds no other path, query, fragment, or credentials.
- `PORT` defaults to 3500 and `HOST` to `127.0.0.1`.
- A missing or bad value throws an error that names the variable. The start prints that error and exits with code 1.
- `GET /health` returns 200 with `{ "status": "ok" }`.
- `GET /openapi.yaml` returns the site contract.
- `GET /` returns `public/index.html` as `text/html`. `GET /app.js` returns `public/app.js` as `text/javascript`.
- Both replies carry the page policy from `design.md` in `content-security-policy`. Its `connect-src` names `'self'` and the BFF origin only.
- `GET /config.json` returns 200 with `bffUrl`, the BFF origin, and `eventTypes`, the 11 `EVENT_TYPES` from `api-events` in their order.
- Every reply carries `x-content-type-options: nosniff`.
- An unknown route gets 404 with the `core-api` error envelope and code `NOT_FOUND`.
- The request log holds the method, route, and status code only.
- No reply holds a token or a secret. The site holds none.

## Acceptance Criteria

- [ ] AC-1: Valid settings and health
  - Given `SITE_BFF_URL` `http://127.0.0.1:3400` and no other variable
  - When the site loads its settings and starts
  - Then it listens on `127.0.0.1:3500`, and `GET /health` returns 200 with `{ "status": "ok" }`
- [ ] AC-2: Bad settings name the variable
  - Given one bad value at a time
  - And the cases are a missing `SITE_BFF_URL`, `ftp://x`, `http://u:p@x`, `http://x/api`, `http://x?a=1`, and `PORT` `abc`
  - When the site starts
  - Then it exits with code 1, and the error names the variable
- [ ] AC-3: Page policy and config
  - Given a site with `SITE_BFF_URL` `http://127.0.0.1:3400`
  - When a client calls `GET /`, `GET /app.js`, `GET /config.json`, and an unknown route
  - Then `/` and `/app.js` carry the page policy with `connect-src 'self' http://127.0.0.1:3400` and `frame-ancestors 'none'`
  - And every reply carries `nosniff`, the config returns the BFF URL and the 11 event types, and the unknown route gets 404 with code `NOT_FOUND`

## Dependencies

- `api-events` for `EVENT_TYPES`.
- ADR-0024 for the page policy and the cross-origin call.
