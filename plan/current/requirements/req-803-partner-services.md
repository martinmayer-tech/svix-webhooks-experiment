---
title: "Requirement: REQ-803 - Partner services"
summary: "The portal, the receiver, the BFF, and the site each send spans under their own name. The receiver span carries the event id and the Svix message id."
status: "active"
version: "0.8.0"
---
# Requirement: REQ-803 - Partner services

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Source:** US-003
**Priority:** must-have

## User Story

As an operator, I see spans from the portal, the receiver, the BFF, and the site, so that every service shows in CloudWatch.

## Functional Requirements

- Each `server.ts` in `partner-portal`, `partner-receiver`, `partner-bff`, and `partner-site` calls `startTracing` with its component id before `buildApp`.
- Each `buildApp` registers `tracingPlugin`, then declares its routes in a plugin that shares the root scope, so `buildApp` stays synchronous. Each shutdown path calls `shutdown()` after `app.close()`.
- A bad tracing value stops each start with exit code 1, as REQ-801 sets.
- After the signature and schema checks pass, the receiver sets three attributes on the `POST /webhooks` server span:
  - `event.id` from the payload `id`
  - `event.type` from the payload `type`
  - `svix.message.id` from the `svix-id` header
- A delivery that fails a check gets none of the three attributes. No unverified value reaches a span.
- A repeat `svix-id` gets 204 before the schema check, so its span gets none of the three either.
- The receiver reads the active span through `@opentelemetry/api`, which the tracing package pins and npm hoists. The receiver manifest does not name it.
- The BFF's `fetch` to the receiver makes a client span and sends `traceparent`. The receiver's server span joins that trace.
- The portal's Svix calls through the `svix` SDK make client spans under the portal request span.
- No span holds the read token, the signing secret, a partner token, or the Svix token.

## Acceptance Criteria

- [ ] AC-1: Each service under its own name
  - Given each of the portal, receiver, BFF, and site apps with tracing on to an in-memory exporter under its component id
  - When each app serves `GET /health`
  - Then each exports one server span `GET /health` whose `service.name` is that component id
- [ ] AC-2: Receiver event attributes
  - Given a receiver with tracing on and a fresh `whsec_` signing secret
  - When a signed `product.created` delivery with `svix-id` `msg_test1` arrives, then a second delivery with a bad signature
  - Then the first span `POST /webhooks` carries `event.id` equal to the payload id, `event.type` `product.created`, and `svix.message.id` `msg_test1`
  - And the second delivery gets 401 and a span with none of the three attributes
- [ ] AC-3: BFF read and receiver call in one trace
  - Given a receiver and a BFF on loopback with tracing on in one test process
  - When a client calls the BFF `GET /v1/webhooks`
  - Then the receiver server span has the BFF server span's trace id, and its parent is the BFF client span
  - And no exported attribute holds the read token

## Dependencies

- REQ-801 for `startTracing` and the plugin.
- ADR-0027 for why the receiver joins by `event.id`.
