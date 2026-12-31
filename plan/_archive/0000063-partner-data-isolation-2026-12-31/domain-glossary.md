---
title: "Domain Glossary - Partner data isolation"
summary: "Terms used for partner data isolation."
status: "active"
version: "0.21.0"
---
# Domain Glossary - Partner data isolation

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Version:** 0.21.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Partner id | The id of the Svix application that the portal made for a partner | `partnerId` | all services |
| Owned event | A customer or order event. It belongs to one partner | none | api-events, webhook-dispatcher |
| Catalogue event | A product or category event. Every partner gets it | none | api-events, webhook-dispatcher |
| Operator key | An API key in `CORE_API_KEYS`. It reaches every record | none | core-api |
| Partner key | An API key in `CORE_API_PARTNER_KEYS`. It reaches the records of one partner | none | core-api |
