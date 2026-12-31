---
title: "Domain Glossary - Failure drills"
summary: "Terms used in the drill and the repair."
status: "active"
version: "0.28.0"
---
# Domain Glossary - Failure drills

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000069-failure-drills
**Version:** 0.28.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Refused event | An event that fails its schema check, or whose partner has no application | none | webhook-dispatcher |
| Forgotten message | A message that Svix stored and never tried, or whose next try never came | none | webhook-dispatcher |
| Queue store | The Valkey node that holds the queue of Svix | none | aws-hosting |
| Archive | The copy of each event that the bus keeps for 14 days | none | aws-hosting |
| Drill | A test that stops one part under load and counts each event at each partner | none | aws-hosting |
