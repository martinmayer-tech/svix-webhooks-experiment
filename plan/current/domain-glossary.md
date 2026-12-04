---
title: "Domain Glossary - Platform skeleton and local stack"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.1.0"
---
# Domain Glossary - Platform skeleton and local stack

**Skill:** [plan](../skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Version:** 0.1.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Local stack | The Compose project at the repo root that runs PostgreSQL, Redis, Kafka, Svix, and Jaeger | stack | local-stack |
| Healthy | A Compose service whose health check passes, as `docker compose up --wait` reports | none | local-stack |
| Telemetry bootstrap | The shared code that creates the logger and starts tracing for a service | none | platform-telemetry |
| Svix JWT secret | The signing secret the Svix server uses for its API tokens. A random development value in `.env` | `SVIX_JWT_SECRET` | local-stack |
| Workspace | One npm workspace package under `src/` | package | platform-telemetry, local-stack |
