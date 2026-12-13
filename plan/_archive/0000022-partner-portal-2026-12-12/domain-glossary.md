---
title: "Domain Glossary - Partner portal for endpoint registration"
summary: "Terms used by the partner portal slice."
status: "active"
version: "0.5.0"
---
# Domain Glossary - Partner portal for endpoint registration

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Version:** 0.5.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Partner | A company that receives webhooks. Each has one Svix application | none | partner-portal |
| Operator | The person who runs the portal and onboards partners | none | partner-portal |
| Operator token | The secret in `PORTAL_OPERATOR_TOKEN` that guards the partner routes | none | partner-portal |
| Partner token | A one-time secret `pp.{partnerId}.{secret}` that a partner sends on each call | token | partner-portal |
| Endpoint | A partner URL that Svix delivers webhooks to | webhook endpoint | partner-portal |
| Auth option | How the endpoint checks a delivery: `none`, `bearer`, `apiKey`, or `basic` | auth type | partner-portal |
| Endpoint view | The endpoint fields the portal returns, with no secret | none | partner-portal |
| Signing secret | The Svix `whsec_` key that signs each delivery | none | partner-portal |
| Test receiver | A local HTTP server in the system tests that records deliveries | receiver | partner-portal tests |
