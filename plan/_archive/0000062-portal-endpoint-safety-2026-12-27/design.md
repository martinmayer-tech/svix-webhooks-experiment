# Design - 0000062-portal-endpoint-safety

## Feature
- Problem: a partner can register a name that points inside, a fault can void a token, and a disabled endpoint looks healthy.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside the archives.
- Feature ID: 0000062-portal-endpoint-safety
- Version: 0.20.0, a minor bump from 0.19.0. `partner-portal`, `partner-bff`, and `webhook-dispatcher` move to 0.20.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I know that no partner can register a name that points inside my network, so that a second guard backs Svix.
  - US-002: As a partner, I get a clear error for text or a header name that Svix refuses, so that I can fix it.
  - US-003: As an operator, I can reissue a token during a Svix fault, so that the partner always holds a token that works.
  - US-004: As a partner, I see which of my endpoints get no webhooks, so that I can replace them.
  - US-005: As an operator, I know that a Svix outage cannot fill the memory of the portal.
  - US-006: As a partner, I know that no cache keeps my token or signing secret.
  - US-007: As an operator, I find no partner input in a request log line, and a line for each odd router error.
- Acceptance criteria confirmed: 6 (AC-1 to AC-6 in `feature-brief.md`)
- Constraints: no new dependency.
- Integrations: DNS joins as a read. Two replies gain one field each.

## Architecture Layer
- Latency target: a host lookup takes at most 3 s.
- Availability target: a DNS fault refuses a registration only. Deliveries go on.
- Scalability target: at most 500 open undos.
- Security: the lookup refuses on any doubt. One message covers a private name and an unknown one, so a partner cannot map the network.
- Data privacy: request log lines lose the raw path and query.
- Observability: the dispatcher logs the code of each odd router error.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22, Fastify 5, Vitest, and Playwright. No new dependency. No database, ORM, or IaC. Build target: local.
- Components: `host-lookup.ts` joins the portal. It asks DNS for A and AAAA records and tests each one with `isPrivateHost`.
- Settings: `PORTAL_ALLOW_PRIVATE_HOSTS` opens private hosts and skips the lookup. `PORTAL_ALLOW_HTTP` opens `http` only.
- Reissue: the first write stages the next hash beside the old one, and the portal accepts both. The second write keeps the next one only.
- Data ownership: the portal owns the metadata of each partner application. The staged hash is an additive key.
- Dependency order: hosts, then tokens and views, then logs, then docs.

## Component Paths
- src/partner-portal/
- src/partner-bff/
- src/webhook-dispatcher/
- src/partner-receiver/
- src/tracing/
- src/end-to-end/
- docs/
- product.yml

## Scope
- In:
  - The seven stories above.
- Out: a second check of stored endpoints, and a button that enables one.
- Deferred: one deadline for a whole stop, and the stale site numbers. A backlog entry holds both.

## Assumptions
- The portal can reach a DNS server that knows public names. Impact if wrong: each registration gets 400.

## Risks
- A name changes its address after the check. Likelihood medium, impact medium. Svix tests the address again at each send.
- A run that sets `PORTAL_ALLOW_HTTP` alone now refuses loopback. Likelihood medium, impact low. The error names the host rule, and the guide sets both.

## Dependencies
- Upstream: the host check (ADR-0033), the partner token (ADR-0017), and the undo runner (ADR-0042).
- Downstream: none.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-2101 - public-hosts | ravintio-implement | One module and one setting |
| REQ-2102 - clean-input | ravintio-implement | Two input rules |
| REQ-2103 - safe-reissue | ravintio-implement | One route |
| REQ-2104 - disabled-mark | ravintio-implement | One field and one page label |
| REQ-2105 - bounded-undo | ravintio-implement | One cap |
| REQ-2106 - safe-replies | ravintio-implement | Two reply headers |
| REQ-2107 - quiet-logs | ravintio-implement | Three serializers and handlers |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 27 DEC 2026 @ 11:16 PM UTC
