---
title: "Domain Glossary - AWS infrastructure as code"
summary: "Terms used for the AWS templates."
status: "active"
version: "0.25.0"
---
# Domain Glossary - AWS infrastructure as code

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Version:** 0.25.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Hub task | The one task that runs Svix, the dispatcher, the portal, and a collector | hub | aws-hosting |
| API task | The one task that runs `core-api` and a collector | none | aws-hosting |
| Partner task | The task of one partner, with its receiver, BFF, and site | partner stack | aws-hosting |
| Task volume | A folder that the containers of one task share and lose with it | none | aws-hosting, service-images |
| Guard folder | The local folder that holds the outbox guard socket | none | core-api |
| Stand-in | A local program that takes the name of an AWS service in the proof | fake | aws-hosting |
