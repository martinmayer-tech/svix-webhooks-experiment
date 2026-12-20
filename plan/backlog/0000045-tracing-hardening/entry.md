---
title: "Backlog Entry: 0000045 - Harden the tracing package before production"
summary: "The P3 security review of the tracing run left one medium and several low findings open. Each suits a local proof but needs action before production."
status: "open"
priority: "medium"
theme: "security"
---
# Backlog Entry: 0000045 - Harden the tracing package before production

**Source feature:** 0000024-adot-cloudwatch-tracing
**Source phase:** P3 Validate and Accept
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-19

---

## Problem

The P3 security review of the tracing run found no critical or high issue. P3 fixed S-002 and the digest part of S-003. These findings stay open:

- S-001, medium: a caller decides the sampled flag and the trace id of each server span. A `00` flag hides the request from tracing.
- S-003, low: CI and the system test run the collector on the host network.
- S-004, low: each outbound `fetch` carries `traceparent`, `X-Amzn-Trace-Id`, and the caller's `tracestate` to any host.
- S-005, low: the export filter passes the span status message through, and undici writes `error.message` into it.
- S-007, low: the OTLP exporter reads more `OTEL_EXPORTER_OTLP_*` variables than the docs name.
- S-008, info: a malformed URL exports no span.
- 0000025 P3 S-001, medium: the REQ-805 support builds each child environment from a denylist, so runner tokens reach the six services.

S-006 joins backlog entry 0000042. S-009, S-010, and S-011 need no action.

## Suggested Action

- Use an always-on sampler. Start a new root span at an edge service, and keep the caller context as a link.
- Run the CI collector on a bridge network with one published port.
- Limit propagation to the project's own hosts.
- Drop or truncate the status message in the export filter, and scan it in the system spec.
- Name every `OTEL_EXPORTER_OTLP_*` variable in the docs, or strip the extra ones before start.
- Build the REQ-805 child environment from an allowlist, as `src/end-to-end/tests/system/support.ts` does.

## Observable condition

A new security review of the tracing package lists S-001, S-003, S-004, S-005, S-007, and S-008 as mitigated.

## Why Deferred

The north star asks for a local proof. The test rounds after the roadmap rows own production hardening (ADR-0016).
