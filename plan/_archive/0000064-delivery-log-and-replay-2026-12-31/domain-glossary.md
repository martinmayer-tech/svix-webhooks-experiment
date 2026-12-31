---
title: "Domain Glossary - Delivery log and replay"
summary: "Terms used for the delivery log and replay."
status: "active"
version: "0.22.0"
---
# Domain Glossary - Delivery log and replay

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Version:** 0.22.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Attempt | One try of Svix to deliver one message to one endpoint | none | partner-portal |
| Delivery log | The attempts of one endpoint, newest first | none | partner-portal |
| Retry | One more attempt for one message, which a partner asks for | resend, in Svix | partner-portal |
| Replay | One more attempt for each failed message since a date | recover, in Svix | partner-portal |
| Test event | The example of an event schema, sent to one endpoint | send-example, in Svix | partner-portal, api-events |
