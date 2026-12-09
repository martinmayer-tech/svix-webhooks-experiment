---
title: "Domain Glossary - API events on Amazon EventBridge"
summary: "Terms used by the EventBridge events slice."
status: "active"
version: "0.3.0"
---
# Domain Glossary - API events on Amazon EventBridge

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Version:** 0.3.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| API event | A record that one successful `core-api` write happened, sent to EventBridge | event | core-api, api-events |
| Event type | One of the 11 kinds of API event, such as `order.created` | detail type, webhook type | core-api, api-events |
| Event envelope | The `Detail` fields every event shares: `id`, `type`, `occurredAt`, and `data` | none | api-events |
| Event data | The type's own payload inside the envelope, under `data` | payload | api-events |
| Event schema | The JSON Schema for one event type's whole `Detail` | none | api-events |
| Outbox | The in-memory queue in `core-api` that holds events until the drainer sends them | queue | core-api |
| Drainer | The loop that takes events from the outbox and calls `PutEvents` | publisher loop | core-api |
| Event sink | The interface a route calls to hand over an event. The outbox and the no-op sink both meet it | none | core-api |
| Publisher | The setting `EVENTS_PUBLISHER` and the sink it selects: `none` or `eventbridge` | none | core-api |
| Fake EventBridge | A test-only HTTP server that speaks the `PutEvents` protocol and records entries | fake bus | core-api tests |
| Event bus | The EventBridge bus named by `EVENT_BUS_NAME` | bus | core-api |
| Event delay | The time from a write to the event's arrival at the bus | none | core-api |
