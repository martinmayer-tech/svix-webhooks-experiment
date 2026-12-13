---
title: "Domain Glossary - Partner receiver and BFF"
summary: "Terms used by the partner receiver and BFF slice."
status: "active"
version: "0.6.0"
---
# Domain Glossary - Partner receiver and BFF

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Version:** 0.6.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Receiver | The per-partner service that checks and keeps each Svix delivery, and serves the read API | partner receiver | partner-receiver |
| BFF | The per-partner backend for a site. It reads the receiver and serves webhook views and a summary | backend for frontend | partner-bff |
| Delivery | One Svix HTTP call to `POST /webhooks` for one message | webhook call | partner-receiver |
| Auth option | The header check the receiver applies: `none`, `bearer`, `apiKey`, or `basic` | auth type | partner-receiver, partner-portal |
| Signing secret | The Svix `whsec_` key that signs each delivery. The portal returns it to the partner | endpoint secret | partner-receiver, partner-portal |
| Check order | Auth header, then signature, then repeat id, then schema | none | partner-receiver |
| Stored event | One kept message: `id`, `eventId`, `eventType`, `occurredAt`, `receivedAt`, and `data` | received event | partner-receiver, partner-bff |
| Repeat delivery | A delivery whose `svix-id` is already in the store. It gets 204 and changes nothing | duplicate | partner-receiver |
| Store cap | The most events the receiver keeps, from `RECEIVER_MAX_EVENTS`. The oldest event leaves first | none | partner-receiver |
| Read token | The secret in `RECEIVER_READ_TOKEN` that the BFF sends to the receiver read API | none | partner-receiver, partner-bff |
| Cursor | An opaque string from `nextCursor` that asks for the next page of a list | none | partner-receiver, partner-bff |
| Stats | The total and the count per event type over the whole store, in each receiver list reply | none | partner-receiver, partner-bff |
| Webhook view | A stored event plus `resource`, `action`, and `subjectId`, as the BFF serves it | view | partner-bff |
| Summary | The BFF reply with `total`, `byEventType`, and `lastReceivedAt` | none | partner-bff |
| Upstream error | A BFF 502 reply when the receiver fails or does not reply within 2 s | none | partner-bff |
| Receipt latency | Time from a delivery request to its 204 reply at the receiver | none | partner-receiver tests |
| Delivery delay | Time from a Svix message send to its stored event at the receiver | none | partner-receiver tests |
