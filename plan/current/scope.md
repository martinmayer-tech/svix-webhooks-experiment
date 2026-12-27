---
title: "Scope - TLS on every reachable service"
summary: "In, out, and deferred boundaries for TLS."
status: "active"
version: "0.17.0"
---
# Scope - TLS on every reachable service

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000059-tls
**Version:** 0.17.0

## In Scope

- `TLS_CERT_FILE` and `TLS_KEY_FILE` in the six services, with a start check and a reload on `SIGHUP` (ADR-0047).
- The stop rule for a socket that never starts TLS.
- The clear-text check on `RECEIVER_URL`, `SVIX_SERVER_URL`, and `SITE_BFF_URL`.
- A system test over TLS, and the Mac guide steps.

### Limits of the scope

- `SQS_ENDPOINT` and `OTEL_EXPORTER_OTLP_ENDPOINT` keep `http`. The first serves local tests, and the second carries allowlisted spans only.
- `PORTAL_ALLOW_HTTP` keeps its meaning. It is a test switch, off by default.

## Out of Scope

- Issuing or renewing certificates. The story map names this as a gap.
- Client certificates.
- HTTP/2.

## Deferred

- An `HSTS` header. Blocked until a partner has a public host name. Until then, a browser follows the link that a person types.
