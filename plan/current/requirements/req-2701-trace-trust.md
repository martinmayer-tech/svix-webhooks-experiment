---
title: "Requirement: REQ-2701 - Trace every request"
summary: "No caller can hide its request from tracing, or join it to another trace."
status: "active"
version: "0.26.0"
---
# Requirement: REQ-2701 - Trace every request

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000067-operations
**Source:** US-004
**Priority:** must-have

## User Story

As an operator, I see each request in tracing, whatever its caller sends, so that nobody can hide.

## Functional Requirements

- A service records a span for each request that it routes, whatever the sampled flag of the caller says.
- A service continues the trace of a caller on the same host that sent no `X-Forwarded-For`.
- Any other request starts a new trace, and links to the trace that its caller named.
- No span holds the text of an error.

## Acceptance Criteria

- [x] AC-1: A caller from outside
  - Given a request through a proxy, with a trace id and the sampled flag off
  - When a service answers it
  - Then the service exports a span with a new trace id and a link to the old one
- [x] AC-2: A caller on the same host
  - Given a request over loopback with the sampled flag off
  - When a service answers it
  - Then the service exports a span under the trace of the caller
- [x] AC-3: No text of an error
  - Given a call that fails with a message
  - When the service exports the span
  - Then the span has the error status and no message
