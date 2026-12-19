---
title: "Requirement: REQ-804 - Log correlation"
summary: "Each request log line carries the trace id and span id of its server span, and only those two fields."
status: "active"
version: "0.8.0"
---
# Requirement: REQ-804 - Log correlation

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Source:** US-004
**Priority:** must-have

## User Story

As an operator, I find a request's log lines by its trace id, so that logs and traces join up.

## Functional Requirements

- `tracingPlugin` wraps the instance's child logger factory, which binds `trace_id` and `span_id` before Fastify writes `incoming request`. A service registers it with `await app.register(tracingPlugin)` before its routes.
- A route declared before the plugin loaded keeps Fastify's factory. For it, `onRequest` replaces `request.log` and `reply.log` with a child logger that binds both fields, so its `incoming request` line holds neither.
- `trace_id` holds the 32 lowercase hex digits of the server span's trace id. `span_id` holds its 16 lowercase hex digits.
- Fastify's `incoming request` and `request completed` lines carry both fields. So does each line a route writes through `request.log`.
- The plugin adds no other log field. It never logs a header, a query string, or a body.
- With tracing off, request lines hold no `trace_id` or `span_id`, and every other field stays as today.
- Log lines outside a request, such as the start line and the dispatcher batch line, stay as today.
- The guide and the package docs state that the X-Ray trace id `1-{8 hex}-{24 hex}` is the same 32 digits with a version prefix and a dash.

## Acceptance Criteria

- [ ] AC-1: Request lines carry the ids
  - Given a Fastify app with `tracingPlugin`, tracing on, and its logger writing JSON lines to a stream
  - When a client calls `GET /health` with a `traceparent` header
  - Then the `incoming request` and `request completed` lines carry `trace_id` equal to the `traceparent` trace id and `span_id` equal to the server span id
- [ ] AC-2: Route lines carry the same ids
  - Given the same app with a route that logs `route ran` through `request.log`
  - When a client calls that route
  - Then the `route ran` line carries the same `trace_id` and `span_id` as that request's `request completed` line
- [ ] AC-3: Tracing off keeps today's lines
  - Given the same app with no OTLP endpoint
  - When a client calls `GET /health`
  - Then no line holds `trace_id` or `span_id`, and the keys of each line match the keys from an app without the plugin

## Dependencies

- REQ-801 for the plugin.
