---
title: "Domain Glossary - Svix webhook dispatch from EventBridge"
summary: "Terms used by the Svix dispatcher slice."
status: "active"
version: "0.4.0"
---
# Domain Glossary - Svix webhook dispatch from EventBridge

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Version:** 0.4.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Dispatcher | The `webhook-dispatcher` service that moves events from SQS to Svix | none | webhook-dispatcher |
| Dispatch queue | The SQS queue that the EventBridge rule targets | queue | webhook-dispatcher |
| Dead-letter queue | The SQS queue that takes a message after 5 failed receives | DLQ | Mac run guide |
| Svix application | One Svix tenant. Each partner gets one, with the partner id as `uid` | app | webhook-dispatcher |
| Svix message | One event sent to one Svix application, which Svix then delivers to its endpoints | message | webhook-dispatcher |
| Event type registry | The start step that creates or updates the 11 event types in Svix | registry | webhook-dispatcher |
| Fan-out | Sending one event to every Svix application | none | webhook-dispatcher |
| Fake AWS | A test-only HTTP server that speaks the `PutEvents` and SQS JSON protocols | fake | webhook-dispatcher tests |
| Dispatch delay | The time from SQS enqueue to the Svix message | none | webhook-dispatcher |
