---
title: "Domain Glossary - BFF sign-in and host check"
summary: "Terms used by the BFF sign-in."
status: "active"
version: "0.16.0"
---
# Domain Glossary - BFF sign-in and host check

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000058-bff-sign-in
**Version:** 0.16.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Sign-in token | The secret that lets one partner's people read that partner's BFF | none | partner-bff, partner-site |
| Read token | The secret that the BFF sends to its receiver. A browser never holds it | none | partner-bff, partner-receiver |
| Host allowlist | The host names that a BFF serves | none | partner-bff |
| Foreign host | A name in the `Host` header that the allowlist does not hold | none | partner-bff |
| Preflight | The `OPTIONS` request that a browser sends before a call with an `Authorization` header | none | partner-bff |
