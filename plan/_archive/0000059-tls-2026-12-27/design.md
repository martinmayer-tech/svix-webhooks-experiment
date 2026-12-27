# Design - 0000059-tls

## Feature
- Problem: every service serves plain HTTP on any address, so tokens and events cross the network in clear text.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside the archives.
- Feature ID: 0000059-tls
- Version: 0.17.0, a minor bump from 0.16.0. The six services move to 0.17.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I can't expose a service in clear text by mistake, so that no token or event leaks.
  - US-002: As an operator, I give a service a certificate and renew it with no restart, so that the receiver keeps its events.
  - US-003: As an operator, I can't send a token to a remote host in clear text, so that no credential leaks.
  - US-004: As a partner, I know that a delivery reaches my page over TLS from end to end, so that I can trust the set-up.
- Acceptance criteria confirmed: 6 (AC-1 to AC-6 in `feature-brief.md`)
- Constraints: no new dependency.
- Integrations: no contract changes.

## Architecture Layer
- Latency target: not constrained. One handshake per connection.
- Availability target: a certificate renewal needs no restart, because a restart empties the receiver's memory store.
- Scalability target: not constrained.
- Security:
  - TLS 1.2 is the lowest version. Node sets the ciphers.
  - A start error names the setting, and never the path or any file content (ADR-0043).
  - No setting turns the start check off. A proxy on another host must speak TLS to the service.
- Data privacy: events hold names and emails. After this row, none crosses a network in clear text by default.
- Observability: the start and each reload log the end date of the certificate.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22, Fastify 5, Vitest, and Playwright. No new dependency. No database, ORM, or IaC. Build target: local.
- Components: each of the six services gains the same `src/tls.ts`. A unit test compares the copies.
- `tls.ts` holds:
  - `isLoopback`: true for `localhost`, `127.0.0.0/8`, `::1`, and the mapped forms.
  - `tlsSettings`: reads both files, checks the pair and its dates, and applies the start check.
  - `serverOptions`: the Fastify options for HTTP or HTTPS, both with `requireHostHeader` false.
  - `announceTls`: logs the end date, and reloads the files on `SIGHUP`.
- Settings: `TLS_CERT_FILE` and `TLS_KEY_FILE`, both PEM. One without the other stops the start. Both also work on loopback.
- Stop rule: `stop-rule.ts` also closes a socket that never finished its handshake. A handshake gets 10 s in all.
- Outbound: `RECEIVER_URL`, `SVIX_SERVER_URL`, and `SITE_BFF_URL` refuse `http` unless the host is loopback. The BFF refuses a redirect from the receiver. After the security review, the two SQS URLs and `EVENTBRIDGE_ENDPOINT` follow the same rule, and Svix calls refuse a redirect too.
- A private authority: Node services read `NODE_EXTRA_CA_CERTS`, and Svix reads `SSL_CERT_FILE`.
- Dependency order: the services, then the flow over TLS, then docs.
- Data ownership: no change.

## Component Paths
- src/core-api/
- src/webhook-dispatcher/
- src/partner-portal/
- src/partner-receiver/
- src/partner-bff/
- src/partner-site/
- src/README.md
- docs/
- product.yml

## Scope
- In:
  - The start check, HTTPS, and the reload in six services.
  - The outbound check in four services.
  - A system test over TLS, and the Mac guide.
- Out: certificate issue, client certificates, and HTTP/2.
- Deferred: `HSTS`, blocked until a partner has a public host name.

## Assumptions
- An operator has a certificate from a public or private authority. Impact if wrong: the service stays on loopback.
- A proxy that ends TLS can also speak TLS to the service. Impact if wrong: the proxy must run on the same host.

## Risks
- A running set-up with a non-loopback `HOST` stops at its next start. Likelihood high, impact low. The error names both settings.
- A silent TCP socket holds a stop. Likelihood high, impact medium. The probe showed it, and the stop rule closes such a socket.
- A certificate expires while the service runs. Likelihood medium, impact high. The start line logs the end date, and `SIGHUP` renews it.

## Dependencies
- Upstream: the stop rule (ADR-0041), the input rules (ADR-0043), and the sign-in token (ADR-0046).
- Downstream: rows 19 to 21 start each service with the same settings.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-1801 - start-check | ravintio-implement | One small module per service |
| REQ-1802 - https-service | ravintio-implement | One small module per service |
| REQ-1803 - outbound-check | ravintio-implement | One rule in four settings files |
| REQ-1804 - tls-flow | ravintio-implement | One system spec |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 27 DEC 2026 @ 09:55 PM UTC
