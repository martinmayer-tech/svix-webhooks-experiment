---
title: "ADR 0065: alarms read AWS metrics and the log lines of the services"
summary: "The templates hold the alarms, and no service gains a metrics library."
status: "accepted"
component: "aws-hosting"
version: "0.26.0"
---
# ADR-0065 - alarms read AWS metrics and the log lines of the services

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000067-operations
**Component:** aws-hosting
**Decided by:** agent
**File:** `docs/adr/0065-alarms-from-logs-and-aws-metrics.md`
**Date:** 2026-12-31T13:20:22Z

## Context

The hosted system has no alarm. AWS services report metrics for the queues, the balancer, the tasks, and the stores. No AWS metric shows an event that a service drops. The services log each of those faults with a fixed message.

## Decision

- `system.yaml` holds the alarms, one email topic, and one dashboard. `partner.yaml` holds one alarm for its task.
- `AlarmEmail` has no default, so no operator deploys a system that nobody watches.
- Log metric filters count the fixed messages for lost events, bus faults, and lost traces. Two more filters count sent and failed events from the batch line. The age metric of Amazon SQS leaves out an event after 3 receives, so the failed events have an alarm of their own.
- A lost event or a dead letter raises an alarm within about a minute. The other alarms wait 3 to 15 minutes, because a deploy stops a service for a short time.
- A service with no healthy target raises an alarm, and so does missing data. A task that stops again and again shows in the calls that the load balancer cannot serve.
- A service logs a fault that stays once a minute, so its alarm does not end before the fault does.
- A test compares each message in a filter with the source. The system test runs the filters on the output of the containers.
- `start-message-move-task` of Amazon SQS sends the dead letters back. The command names the queue, because EventBridge can also put events there.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| An OpenTelemetry metrics SDK in each service | Named metrics | New code in six services | The log lines hold the same facts |
| A fourth stack for the alarms | A smaller system template | An operator can forget it | A system with no alarm is the fault to repair |
| A redrive tool of our own | It could pick events | More code with rights on both queues | The AWS command moves them all, and Svix refuses repeats |

## Affected Components

| Component | Impact |
|-----------|--------|
| aws-hosting | Alarms, filters, a topic, and a dashboard |

## Consequences

**Positive:**
- The operator hears a fault from AWS, not from the partner.

**Negative:**
- A log message is now a contract. A change to one must change its filter.

**Risks:**
- A wrong metric name gives a silent alarm. The guide shows how to check most of them after the first deploy. The 5xx metrics have no data until a first error.

## Related ADRs

- ADR-0061 - extends
- ADR-0048 - related-to
- ADR-0041 - related-to
