---
title: "Domain Glossary - Portal endpoint safety"
summary: "Terms used for portal endpoint safety."
status: "active"
version: "0.20.0"
---
# Domain Glossary - Portal endpoint safety

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Version:** 0.20.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Public host | A host whose every address is outside the ranges of ADR-0033 | none | partner-portal |
| Private host | A host with at least one address inside those ranges, or a localhost name | none | partner-portal |
| Staged hash | The hash of a reissued token before it replaces the old one | none | partner-portal |
| Disabled endpoint | An endpoint that gets no webhooks | none | partner-portal |
