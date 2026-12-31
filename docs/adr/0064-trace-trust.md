---
title: "ADR 0064: a service trusts the trace of a caller on its own host only"
summary: "Each service samples every request, and starts a new trace for a caller from outside."
status: "accepted"
component: "tracing"
version: "0.26.0"
---
# ADR-0064 - a service trusts the trace of a caller on its own host only

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000067-operations
**Component:** tracing
**Decided by:** agent
**File:** `docs/adr/0064-trace-trust.md`
**Date:** 2026-12-31T13:20:22Z

## Context

A caller sends a `traceparent` header with a trace id and a sampled flag. Each service followed both. The flag `00` hid the request from tracing, and a chosen trace id joined it to a trace of someone else (0000045 S-001). A load balancer also adds an X-Ray header of its own.

The BFF calls its receiver on the same host, and both spans belong in one trace.

## Decision

- Each service samples every request, whatever the caller sends.
- A service continues the trace of a request from a loopback address with no `X-Forwarded-For` and no `Forwarded` header.
- Any other request starts a new trace. Its span links to the trace that the caller named, with the ids only.
- The dispatcher keeps the trace that EventBridge carries, because only `core-api` writes to the bus.
- The export filter drops the status message of a span, because a client library puts error text there.

The agent accepts three low findings of 0000045:

- S-003: the CI collector stays on the host network, because the runner serves one job.
- S-007: the operator owns the other `OTEL_EXPORTER_OTLP_*` variables, and the docs name them.
- S-008: a URL that no router can read exports no span. It gets 400 and reaches no route.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A setting that lists trusted callers | Works across hosts | One more setting to get wrong | No service calls another one across hosts |
| No trust at all | One rule | The BFF and its receiver lose their shared trace | The operator needs that trace |
| Sampling of a share of requests | Lower cost | A lost event may have no trace | The traffic of one partner is small |

## Affected Components

| Component | Impact |
|-----------|--------|
| tracing | The sampler, the parent rule, and the export filter |

## Consequences

**Positive:**
- No header of an outside caller changes what the operator sees.

**Negative:**
- A partner that traces its own calls finds a link in place of a shared trace.

**Risks:**
- A proxy on the same host that sends no `X-Forwarded-For` makes each caller look local.

## Related ADRs

- ADR-0026 - extends
- ADR-0027 - extends
- ADR-0060 - related-to
