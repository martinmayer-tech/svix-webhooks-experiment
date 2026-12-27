# Design - 0000058-bff-sign-in

## Feature
- Problem: a partner's BFF gives its events to anyone who can reach it. A probe with no credential got 200 with the partner's counts, and so did one with `Host: evil.example`.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside the archives.
- Feature ID: 0000058-bff-sign-in
- Version: 0.16.0, a minor bump from 0.15.0. `partner-bff` and `partner-site` move to 0.16.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a partner, I know that only a caller with my sign-in token can read my webhooks, so that my customers' data stays private.
  - US-002: As a partner, I know that a hostile web page can't reach my BFF through its own host name, so that nothing leaks.
  - US-003: As a partner user, I sign in and out on the site, so that I control who sees my webhooks on this screen.
- Acceptance criteria confirmed: 5 (AC-1 to AC-5 in `feature-brief.md`)
- Constraints: no user store, no new dependency.
- Integrations: `src/partner-bff/openapi.yaml` gains the bearer scheme, 401, and 421.

## Architecture Layer
- Latency target: the page load p95 stays within the REQ-605 target. A preflight adds one round trip per path, then the browser keeps it for 10 minutes.
- Availability target: not constrained.
- Scalability target: one instance per partner.
- Security:
  - Auth: one bearer token per BFF, set by `BFF_SIGN_IN_TOKEN`. The BFF compares SHA-256 digests in constant time.
  - The sign-in token must differ from `RECEIVER_READ_TOKEN`, so a browser never holds a token that opens the receiver.
  - The page holds the token in memory only. No cookie exists, so no other site can send the credential.
  - Data class: the token is a secret. The log already redacts the `authorization` header.
- Data privacy: the events hold customer names and emails. After this row, no reply holds one without a token.
- Observability: the existing request log line holds the 401 and 421 status.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22, Fastify 5, Vitest, and Playwright. No new dependency. No database, ORM, or IaC. Build target: local.
- Components:
  - `partner-bff` gains `src/sign-in.ts` for the token check and `src/host-names.ts` for the allowlist.
  - `partner-site` changes `public/index.html` and `public/app.js` only.
- Check order in the BFF: missing or repeated `Host`, `Host` allowlist, preflight, address limit, unknown route, failure limit, then token.
- The `Host` allowlist holds `localhost`, `127.0.0.1`, `[::1]`, a specific `HOST`, and each name in `BFF_ALLOWED_HOSTS`. The check ignores the port. `/health` skips it, because a health check often calls by address.
- A preflight from the allowed origin to a `/v1` path gets 204 with `GET`, `Authorization`, and a 600 s age. Any other preflight still gets 404 with no CORS permission.
- `/v1` routes need the token. `/health`, `/openapi.yaml`, and unknown routes do not.
- A missing token gets 401 and does not count as a failure, in all four services with that limit. The security review showed that any web page could lock a user out.
- The page:
  - Before sign-in it shows the form only, and calls neither the site config nor the BFF.
  - A 401 drops the token and every value on show, and brings the form back.
  - A 429 shows the wait and keeps the token.
  - Sign out drops the token, every value on show, and every open reply.
- Settings: `BFF_SIGN_IN_TOKEN` (required, 32 or more visible ASCII characters), `BFF_ALLOWED_HOSTS` (optional, names split by commas), and `AUTH_FAILURES_PER_MINUTE` (default 20).
- Dependency order: the BFF, then the site and the suites that read a BFF, then docs.
- Data ownership: the BFF owns its failure counts.

## Component Paths
- src/partner-bff/
- src/partner-site/
- src/partner-receiver/
- src/end-to-end/
- src/tracing/
- src/README.md
- docs/
- product.yml
- package-lock.json

## Scope
- In:
  - The token check, the failure limit, the `Host` allowlist, and the preflight in the BFF.
  - The sign-in form, sign-out, and messages on the site.
  - The token in every suite and guide step that reads a BFF.
- Out: named users, passwords, and roles. A sign-in for the site's own files.
- Deferred: single sign-on, blocked until a partner names its identity provider.

## Assumptions
- People at one partner may share one token. Impact if wrong: the partner needs named users.
- The token crosses loopback only until row 18 adds TLS. Impact if wrong: a network reader could take it.

## Risks
- A running BFF stops at its next start with no `BFF_SIGN_IN_TOKEN`. Likelihood high, impact low. The error names the variable, and the docs list it.
- A late reply shows data after sign-out. Likelihood medium, impact high. Sign-out moves every request counter on, and a test holds a reply over a sign-out.
- A real host name is missing from the allowlist. Likelihood medium, impact medium. The 421 and the docs name the setting.

## Dependencies
- Upstream: the failure limit (ADR-0045), the input rules (ADR-0043), and the envelope rules (ADR-0032).
- Downstream: row 18 adds TLS, and its host names go in `BFF_ALLOWED_HOSTS`.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-1701 - bff-token | ravintio-implement | One hook and one setting |
| REQ-1702 - host-allowlist | ravintio-implement | One hook and one setting |
| REQ-1703 - site-sign-in | ravintio-implement | Page changes that Playwright drives |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 27 DEC 2026 @ 09:30 PM UTC
