---
title: "ADR 0047: TLS in each service, and no clear text beyond loopback"
summary: "Each service serves HTTPS from two PEM files. It refuses a non-loopback HOST without them, and refuses to send a secret over http to a remote host."
status: "accepted"
component: "all services"
version: "0.17.0"
---
# ADR-0047 - TLS in each service, and no clear text beyond loopback

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000059-tls
**Component:** all services
**Decided by:** agent
**File:** `docs/adr/0047-tls-in-each-service.md`
**Date:** 2026-12-27T21:56:42Z

## Context

Six services serve plain HTTP on any address that `HOST` names. Three security reviews name this gap (0000040 S-001, 0000042 S-002, and 0000054 S-008). The docs tell an operator to keep the default `HOST`, but nothing enforces it. A real partner's Svix deliveries must reach a receiver from another host.

## Decision

- `TLS_CERT_FILE` and `TLS_KEY_FILE` name PEM files. With both, a service serves HTTPS with TLS 1.2 or later, on loopback too.
- With neither, `HOST` must be a loopback address or `localhost`. Any other value stops the start. No setting turns this off.
- A pair that does not match, can't be read, or is not valid now stops the start. The error names the setting only (ADR-0043).
- `SIGHUP` loads renewed files with no restart, because a restart empties the receiver store (ADR-0021). A bad pair changes nothing and logs an error.
- These URL settings refuse `http` to a remote host, because each carries a secret or an event:
  - `RECEIVER_URL`, `SVIX_SERVER_URL`, and `SITE_BFF_URL`
  - `SQS_QUEUE_URL`, `SQS_ENDPOINT`, and `EVENTBRIDGE_ENDPOINT`
- The BFF refuses a redirect from the receiver. The portal and the dispatcher refuse one from Svix.
- `OTEL_EXPORTER_OTLP_ENDPOINT` keeps `http` to any host, because its spans hold no payload or credential.
- The stop rule also closes a socket that never finished its handshake. A probe held a stop past 11 s with one.
- Each service keeps its own copy of `tls.ts` (ADR-0032).

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A proxy that ends TLS in front of each service | Renews certificates by itself | Adds a process to run and test. The service still accepts clear text from anyone who reaches it | A rule in the docs is what failed so far |
| A setting that allows clear text beyond loopback | Fits a proxy on another host | One wrong value brings the gap back | The proxy can speak TLS to the service |
| A warning in place of a stop | No running set-up breaks | Nobody reads it | The row asks for a refusal |
| A restart to renew | Less code | The receiver loses its events, and `core-api` its data | Partners would lose events at each renewal |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api, webhook-dispatcher, partner-portal, partner-receiver, partner-bff, partner-site | Two settings, the start check, HTTPS, and the reload |
| partner-bff, partner-portal, webhook-dispatcher, partner-site | The outbound check |

## Consequences

**Positive:**
- No token or event can cross a network in clear text by default.
- A renewal drops no event.

**Negative:**
- A set-up with a remote `HOST` or a remote `http` URL needs a certificate before its next start.
- A container that publishes a port needs a certificate, because it must listen on all its addresses.

**Risks:**
- With `HOST=localhost`, a reload renews only the first of two addresses. Use `127.0.0.1`, or restart.
- A certificate can expire while the service runs. The log holds its end date.

## Related ADRs

- ADR-0023 - amends
- ADR-0032 - depends-on
- ADR-0041 - extends
- ADR-0043 - extends
- ADR-0046 - extends

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
