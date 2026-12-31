---
title: "Domain Glossary - Endpoint control"
summary: "Terms used for endpoint control."
status: "active"
version: "0.23.0"
---
# Domain Glossary - Endpoint control

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000065-endpoint-control
**Version:** 0.23.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Change | A new URL, description, event type list, or auth for an existing endpoint | patch, in Svix | partner-portal |
| Rotation | A new signing secret from Svix, with 24 hours of overlap | none | partner-portal |
| Overlap | The 24 hours in which both secrets sign each delivery | grace period, in Svix | partner-portal |
| Turn on | A disabled endpoint gets webhooks again | enable | partner-portal |
