# webhook-dispatcher: scope

## In scope

- Event type upsert, the SQS consumer, the Svix sender, settings, and `GET /health`.
- A test fake for EventBridge and SQS, and system tests against a real Svix server.
- A Compose file for Svix and PostgreSQL on the Mac.

## Out of scope

- Partner applications and endpoints, which roadmap row 5 adds.
- Tracing, which roadmap row 7 adds.
- Infrastructure as code for the queue and the rule.

## Deferred

Nothing.
