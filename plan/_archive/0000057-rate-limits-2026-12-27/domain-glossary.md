---
title: "Domain Glossary - Rate limits on the public APIs"
summary: "Terms used by the rate limits."
status: "active"
version: "0.15.0"
---
# Domain Glossary - Rate limits on the public APIs

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000057-rate-limits
**Version:** 0.15.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Caller | An address, an API key, or a partner that a limit counts | none | the four services |
| Address | An IPv4 address, or the /64 network of an IPv6 address | none | the four services |
| Window | The 60 s that start at a caller's first request | none | the four services |
| Request limit | The most requests one caller may send in a window | none | core-api, partner-portal, partner-bff |
| Failed auth limit | The most wrong credentials one address may send in a window | failure limit | core-api, partner-portal, partner-receiver |
