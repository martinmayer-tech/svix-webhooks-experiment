---
title: "Domain Glossary - Walking skeleton with products CRUD"
summary: "Terms used by the walking skeleton."
status: "active"
version: "0.1.0"
---
# Domain Glossary - Walking skeleton with products CRUD

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Version:** 0.1.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Partner | An outside business that calls `core-api` and, in later rows, takes its webhooks | client | core-api |
| Product | A catalogue item with a name, an optional SKU, and a price | item | core-api |
| Money | An amount in minor units with an ISO 4217 currency code | price | core-api |
| API key | A shared secret that a partner sends in the `x-api-key` header | key | core-api |
| Contract | The OpenAPI 3.1 file `src/core-api/openapi.yaml` | spec | core-api |
| Error envelope | The `{ "error": { "code", "message", "details" } }` body of every error | error body | core-api |
