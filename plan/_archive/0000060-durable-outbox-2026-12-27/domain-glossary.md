---
title: "Domain Glossary - Durable event outbox"
summary: "Terms used by the outbox file."
status: "active"
version: "0.18.0"
---
# Domain Glossary - Durable event outbox

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000060-durable-outbox
**Version:** 0.18.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Outbox file | The local file that holds each event the bus has not accepted yet | journal | core-api |
| Add line | A line of the outbox file that holds one event and its trace header | none | core-api |
| Done line | A line of the outbox file that lists the ids of events that need no more work | none | core-api |
| Torn line | A last line with no line end, left by a crash during a write | none | core-api |
| Outage | A time when each `PutEvents` call fails as a whole | none | core-api |
