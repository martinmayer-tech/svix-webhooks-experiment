---
title: "ADR 0023: BFF without user sign-in, bound to loopback with one CORS origin"
summary: "partner-bff has no user sign-in in this row. It binds to 127.0.0.1 by default, holds the read token server-side, and allows one CORS origin from BFF_ALLOWED_ORIGIN."
status: "proposed"
component: "partner-bff"
version: "0.6.0"
---
# ADR-0023 - BFF without user sign-in, bound to loopback with one CORS origin

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Component:** partner-bff
**Decided by:** agent
**File:** `docs/adr/0023-bff-loopback-without-sign-in.md`
**Date:** 2026-12-13T03:33:08Z

## Context

The BFF serves stored events to a site. The events hold fake customer names and emails from `core-api`, so they are internal data. The brief puts BFF sign-in out of scope, and roadmap row 0000041 builds the site. A browser site on another origin needs a CORS header to call the BFF. The read token must never reach a browser.

## Decision

- The BFF has no user sign-in in this row.
- The BFF binds to `127.0.0.1` by default. `HOST` can change it, and the Mac guide sets no other value for the BFF.
- The BFF holds `RECEIVER_READ_TOKEN` server-side and sends it only to the receiver. No reply body or header holds it.
- `BFF_ALLOWED_ORIGIN` names the one origin that gets `Access-Control-Allow-Origin`. Unset, the BFF sends no CORS header.
- The BFF serves only `GET` routes.
- The request log redacts `authorization` and never logs a body.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Partner sign-in with portal tokens | Real user auth | The site and its sign-in flow belong to row 0000041 | The brief puts BFF sign-in out of scope |
| Pass the read token to the browser | No BFF auth code | Any page script could read the token and call the receiver | The token must stay server-side |
| Allow any CORS origin | Any local site works | Any page the user opens could read the events | One named origin limits the readers |
| A static API key for the BFF | Stops casual callers | A browser site would have to hold the key | It moves the secret into the browser |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-bff | Binds to loopback, holds the read token, and sets one CORS origin |
| partner-receiver | None. It still checks the read token |

## Consequences

**Positive:**
- The read token never leaves the server side.
- A site on one origin can call the BFF with no secret of its own.

**Negative:**
- Any process on the same host can read the events through the BFF.
- Row 0000041 must add sign-in before the BFF binds beyond loopback.

**Risks:**
- An operator sets `HOST=0.0.0.0` on the BFF and exposes the events to the network. The service docs mark loopback as the only safe bind in this row.

## Related ADRs

- ADR-0020 - depends-on
- ADR-0021 - depends-on
