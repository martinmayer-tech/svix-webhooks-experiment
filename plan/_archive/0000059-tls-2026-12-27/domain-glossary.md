---
title: "Domain Glossary - TLS on every reachable service"
summary: "Terms used by TLS in each service."
status: "active"
version: "0.17.0"
---
# Domain Glossary - TLS on every reachable service

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000059-tls
**Version:** 0.17.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Loopback | An address that only the same host can reach: `127.0.0.0/8`, `::1`, or `localhost` | none | all services |
| Start check | The rule that stops a start on a non-loopback `HOST` with no certificate | none | all services |
| Certificate pair | The PEM certificate and the PEM key that belong together | pair | all services |
| Private authority | A certificate authority that an operator runs, which no system trusts by default | private CA | partner-bff, Svix |
| Reload | A read of the certificate pair on `SIGHUP`, with no restart | none | all services |
