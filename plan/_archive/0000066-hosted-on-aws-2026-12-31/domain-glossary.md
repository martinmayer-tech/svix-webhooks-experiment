---
title: "Domain Glossary - Production images"
summary: "Terms used for the production images."
status: "active"
version: "0.24.0"
---
# Domain Glossary - Production images

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000066-hosted-on-aws
**Version:** 0.24.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Bundle | One JavaScript file that holds a service and its packages | build output | service-images |
| Image | A container image that runs one bundle | none | service-images |
| Trusted proxy | An address whose `X-Forwarded-For` header a service believes | load balancer | four services |
| Caller address | The address that a rate limit counts | client address | four services |
