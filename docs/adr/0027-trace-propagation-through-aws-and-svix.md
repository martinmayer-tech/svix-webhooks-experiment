---
title: "ADR 0027: Trace propagation through EventBridge, SQS, and Svix"
summary: "W3C trace context carries traces over HTTP. The X-Ray header rides on the PutEvents TraceHeader, and AWS copies it to the SQS AWSTraceHeader attribute. Svix carries no trace header, so the receiver joins the flow by event id and Svix message id."
status: "accepted"
component: "tracing"
version: "0.8.0"
---
# ADR-0027 - Trace propagation through EventBridge, SQS, and Svix

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Component:** tracing
**Decided by:** agent
**File:** `docs/adr/0027-trace-propagation-through-aws-and-svix.md`
**Date:** 2026-12-19T12:26:18Z

## Context

One event crosses `core-api`, an EventBridge bus, an SQS queue, the dispatcher, Svix, and a partner receiver (ADR-0011, ADR-0013, ADR-0015). HTTP hops can carry a header. EventBridge takes an X-Ray header in the `PutEvents` `TraceHeader` field, and AWS copies it to the SQS `AWSTraceHeader` system attribute. Svix sends its own delivery headers and no caller trace header. The `awsxray` exporter sends traces to X-Ray, which CloudWatch reads. The exporter needs X-Ray trace ids.

## Decision

- HTTP hops use W3C `traceparent`. The composite propagator also reads and writes the X-Ray header.
- The tracer provider uses the AWS X-Ray id generator. Each trace id then starts with its epoch seconds, as X-Ray needs.
- `core-api` starts a publish span per outbox event. Its X-Ray header rides on the `PutEvents` entry as `TraceHeader`.
- The dispatcher asks SQS for `AWSTraceHeader` and starts its process span under it. A missing or malformed header starts a new trace.
- The test fakes copy `TraceHeader` to `AWSTraceHeader`, as AWS does.
- Svix ends the trace. The dispatcher and receiver spans both carry `event.id`. The receiver span also carries `svix.message.id`, and the awsxray exporter indexes both.
- The terms publish span, process span, export filter, sink, and export delay are new. The feature domain glossary defines each.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Put `traceparent` in the webhook payload | One trace runs to the receiver | Changes all 11 partner payload schemas. Leaks internal ids to partners | Partner contracts stay clean |
| Put `traceparent` in the Svix message metadata | No payload change | Svix does not forward metadata as a delivery header. The receiver can't read it | Svix can't carry it |
| Trace context in the EventBridge `Detail` | Works without `TraceHeader` | Changes the event envelope and the dispatcher parser | AWS already offers `TraceHeader` |
| W3C ids with the default id generator | No X-Ray package | X-Ray refuses trace ids without a valid time prefix | CloudWatch would drop the spans |
| `TraceHeader` to `AWSTraceHeader`, joined by `event.id` after Svix | Uses native AWS paths. No contract change | Two traces per event, joined by an attribute | Chosen |

## Affected Components

| Component | Impact |
|-----------|--------|
| tracing | Propagators, id generator, and X-Ray header helpers |
| core-api | Publish span and `TraceHeader`. The fake records the header |
| webhook-dispatcher | Reads `AWSTraceHeader`. The fake copies the header |
| partner-receiver | Adds `event.id`, `event.type`, and `svix.message.id` after its checks |

## Consequences

**Positive:**
- The event path from request to Svix call shows as one trace in CloudWatch.
- No partner payload or contract changes.

**Negative:**
- A delivery shows as a second trace. The operator joins it by `event.id`.
- The fakes must copy the header as AWS does, so a fake can hide an AWS gap.

**Risks:**
- EventBridge may not copy `TraceHeader` for an SQS target as documented. The Mac check reads both segments in one trace to prove it.

## Related ADRs

- ADR-0011 - depends-on
- ADR-0013 - depends-on
- ADR-0015 - related-to
- ADR-0026 - depends-on
