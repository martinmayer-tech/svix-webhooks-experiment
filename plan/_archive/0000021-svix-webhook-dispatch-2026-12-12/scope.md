---
title: "Scope - Svix webhook dispatch from EventBridge"
summary: "In, out, and deferred boundaries for the Svix dispatcher slice."
status: "active"
version: "0.4.0"
---
# Scope - Svix webhook dispatch from EventBridge

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Version:** 0.4.0

## In Scope

- A new `src/webhook-dispatcher` service with its manifest and docs.
- Event type upsert in Svix at start, with each type's JSON Schema.
- An SQS long-poll consumer that validates each EventBridge event.
- A Svix sender that sends each event to every application and treats 409 as sent.
- Settings, a health route, and a start that stops on a bad value.
- A test-only fake for EventBridge and SQS, and Playwright tests against a real Svix server.
- PostgreSQL and Svix server as service containers in CI.
- A Compose file for Svix and a Mac run guide section for a real queue and rule.
- Updates to the living docs.

## Out of Scope

- Partner applications and endpoints with auth options. Roadmap row 5. The story map names it as a gap.
- Webhook receipt, verification, and storage. Roadmap row 6. The story map names it as a gap.
- Tracing. Roadmap row 7.
- Infrastructure as code for the queue and the rule.
- Changes to `core-api` and `api-events`.
- Any database besides the Svix PostgreSQL.

## Deferred

- Nothing deferred.
