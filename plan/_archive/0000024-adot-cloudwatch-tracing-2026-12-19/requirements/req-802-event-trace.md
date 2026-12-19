---
title: "Requirement: REQ-802 - Event trace"
summary: "core-api puts the publish span's X-Ray header on each PutEvents entry, the fakes carry it to the SQS AWSTraceHeader attribute, and the dispatcher continues the trace into its Svix call."
status: "active"
version: "0.8.0"
---
# Requirement: REQ-802 - Event trace

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Source:** US-002
**Priority:** must-have

## User Story

As an operator, I follow one trace from a `core-api` request to the dispatcher's Svix call, so that I see each event's delays.

## Functional Requirements

- `src/core-api/src/server.ts` calls `startTracing('core-api', process.env)` before `buildApp`. `buildApp` registers `tracingPlugin`. The signal handlers call `shutdown()` after `app.close()`.
- At enqueue, the outbox starts a publish span under the active request span. Its name is `publish {event type}`, its kind is producer, and it carries `event.type` and `event.id`.
- The outbox writes `toXrayHeader` of the publish span on the `PutEvents` entry as `TraceHeader`. A retried entry keeps the same header.
- The publish span ends when `PutEvents` accepts the entry. An entry dropped after its last try ends the span with status error.
- With tracing off, the entry holds the four fields it holds today and no `TraceHeader`.
- `src/core-api/tests/system/fake-eventbridge.ts` accepts an optional string `TraceHeader` and records it on the entry.
- `src/webhook-dispatcher/tests/system/fake-aws.ts` keeps an entry's `TraceHeader` on its queued message. `ReceiveMessage` returns it as `Attributes.AWSTraceHeader` when `MessageSystemAttributeNames` holds `AWSTraceHeader` or `All`, as AWS does.
- `src/webhook-dispatcher/src/sqs-api.ts` asks for `MessageSystemAttributeNames: ['AWSTraceHeader']`. `QueueMessage` gains an optional `traceHeader`.
- `src/webhook-dispatcher/src/server.ts` calls `startTracing('webhook-dispatcher', process.env)` and registers `tracingPlugin`. Shutdown calls `shutdown()` after the consumer stops.
- For each valid message the consumer starts a process span. Its name is `process {event type}`, its kind is consumer, and it carries `event.type` and `event.id`. Its parent comes from `fromXrayHeader(traceHeader)`.
- A missing or malformed header starts a new trace. The message is still sent.
- The Svix calls for one event run inside that event's process span context. The undici instrumentation makes each call a child client span.
- The process span ends after the outcome. A `failed` outcome sets status error.
- Each Svix message id the API returns becomes a `svix message created` event on the process span, with `svix.message.id`. One event fans out to many applications, so each id is its own span event.

## Acceptance Criteria

- [ ] AC-1: Publish span and TraceHeader
  - Given `core-api` with tracing on to an in-memory exporter and an outbox over a recording `PutEvents` client
  - When `POST /api/v1/products` returns 201 and the outbox drains
  - Then the entry's `TraceHeader` matches `^Root=1-[0-9a-f]{8}-[0-9a-f]{24};Parent=[0-9a-f]{16};Sampled=1$`
  - And its Root is the server span's trace id, and its Parent is the publish span id
  - And the publish span is a child of the server span, with `event.type` `product.created`
  - But with tracing off, the entry holds `Source`, `DetailType`, `Detail`, and `EventBusName` only
- [ ] AC-2: The fakes carry the header
  - Given the dispatcher fake AWS server
  - When a `PutEvents` entry carries a `TraceHeader` and `ReceiveMessage` asks for `AWSTraceHeader`
  - Then the message holds `Attributes.AWSTraceHeader` equal to that header, and a receive that asks for no attribute gets no `Attributes`
  - And the `core-api` fake lists the `TraceHeader` on its recorded entry
- [ ] AC-3: Process span continues the trace
  - Given the dispatcher consumer with tracing on and the `svix` SDK pointed at a local HTTP server
  - And a queue message whose `traceHeader` names trace `T` and span `P`
  - When `runOnce()` runs
  - Then a consumer span `process product.created` has trace `T`, parent `P`, and the event id in `event.id`
  - And the client span for the Svix call is its child
  - And a second message with a malformed header gets a new trace and outcome `sent`

## Dependencies

- REQ-801 for `startTracing`, the plugin, and the header helpers.
- ADR-0027 for the propagation path. ADR-0011 and ADR-0013 for the fakes.
