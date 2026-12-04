---
title: "Backlog Entry: 0000015 - End-to-end tracing and correlated logging"
summary: "End-to-end tracing and correlated logging"
status: "open"
priority: "medium"
theme: "initiative"
---
# Backlog Entry: 0000015 - End-to-end tracing and correlated logging

**Source feature:** 0000014-tracing-and-logging
**Source phase:** I-B Activate
**Deferral source:** human request
**Date filed:** 2026-12-04

---

## Problem

A request that crosses REST, Kafka, Svix, and the consumer leaves no single trace, and logs do not share an id across services.

## Suggested Action

Instrument every service with OpenTelemetry. Carry the W3C trace context in Kafka message headers and in the webhook payload or headers. Emit JSON logs with `pino` that hold the trace id and span id. Export traces to Jaeger.

## Observable condition

One `POST /products` yields one trace in Jaeger with spans from `resource-api`, `webhook-dispatcher`, and `consumer-app`, and each service's log lines for it carry that trace id.

## Why Deferred

The human charted this work as one step of initiative 0000001. It runs in step order.
