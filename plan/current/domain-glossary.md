---
title: "Domain Glossary - Categories, customers, and orders"
summary: "Terms used by the catalogue and orders slice."
status: "active"
version: "0.2.0"
---
# Domain Glossary - Categories, customers, and orders

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Version:** 0.2.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Category | A flat group of products with a unique `slug` | group | core-api |
| Slug | A lowercase, hyphenated key for a category, unique across categories | handle | core-api |
| Customer | A fake buyer with a name and a unique email | buyer | core-api |
| Order | A customer's purchase of one or more product lines, with a status | purchase | core-api |
| Order line | One product in an order, with its quantity and a price snapshot | line item | core-api |
| Price snapshot | The product name and unit price that an order line copies at order time | none | core-api |
| Order status | One of `pending`, `paid`, `shipped`, `delivered`, or `cancelled` | state | core-api |
| Status machine | The table of allowed status moves in ADR-0007 | lifecycle | core-api |
| Orphaning delete | A delete that would leave another record pointing at nothing | none | core-api |
| Event type | One of the 11 kinds of change that row 3 publishes, such as `order.created` | webhook type | core-api |
