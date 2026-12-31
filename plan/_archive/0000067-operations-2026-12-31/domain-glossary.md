---
title: "Domain Glossary - Operations"
summary: "Terms used for alarms and redrive."
status: "active"
version: "0.26.0"
---
# Domain Glossary - Operations

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000067-operations
**Version:** 0.26.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Dead letter | An event that used up its tries and waits in the dead-letter queue | stuck event | aws-hosting |
| Redrive | The move of dead letters back to the dispatch queue | none | aws-hosting |
| Log metric | A CloudWatch metric that counts matching log lines | metric filter | aws-hosting |
| Lost event | An event that a service dropped, so no partner can get it | none | core-api, webhook-dispatcher |
| Link | A pointer from a span to another trace, with no shared parent | span link | tracing |
| Outside caller | A caller on another host, or one behind a proxy | edge caller | tracing |
