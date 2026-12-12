---
title: "ADR 0013: carry events from EventBridge to the dispatcher through an SQS queue"
summary: "An EventBridge rule targets an SQS queue with a dead-letter queue, and webhook-dispatcher long-polls it with @aws-sdk/client-sqs 3.1189.0."
status: "accepted"
component: "webhook-dispatcher"
version: "0.4.0"
---
# ADR-0013 - Carry events from EventBridge to the dispatcher through an SQS queue

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Component:** webhook-dispatcher
**Decided by:** agent
**File:** `docs/adr/0013-sqs-dispatch-queue.md`
**Date:** 2026-12-12T03:12:49Z

## Context

`core-api` publishes 11 event types to an EventBridge bus (ADR-0011). Roadmap row 4 turns each event into a Svix message. EventBridge pushes to a target. The dispatcher runs on the Mac with no public URL, and CI has no AWS account.

## Decision

- An EventBridge rule matches `source: ["core-api"]` and targets one SQS standard queue.
- The queue has a redrive policy with `maxReceiveCount` 5 and a dead-letter queue.
- `webhook-dispatcher` long-polls with `@aws-sdk/client-sqs` 3.1189.0, the latest stable release at registry.npmjs.org on 2026-12-12.
- It deletes a message only after every Svix send succeeds. A failed send leaves the message for SQS to return.
- It deletes a body that fails parsing or its schema, with an error log line.
- `SQS_ENDPOINT` overrides the SDK endpoint. Tests point it at a local fake that also speaks `PutEvents`.
- The Mac guide creates and deletes the queues and the rule with the AWS CLI. No infrastructure as code in this row.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| EventBridge API destination to an HTTP route | No queue | Needs a public HTTPS URL, which the Mac lacks. Retries live in EventBridge | The dispatcher can't receive it locally |
| A Lambda target | Managed scaling | Needs a deploy pipeline and an AWS account in CI | Out of reach for a local proof |
| EventBridge Pipes from SQS to an API destination | No dispatcher code | Same public URL need, and Svix auth in a connection | The proof needs code that CI can run |
| SQS FIFO queue | Order per group | EventBridge sends no group id without extra config, and order adds nothing for webhooks | Standard queue meets the need |

## Affected Components

| Component | Impact |
|-----------|--------|
| webhook-dispatcher | New SQS consumer and four settings |
| docs/mac-run-guide.md | New dispatch section |

## Consequences

**Positive:**
- The dispatcher needs no inbound network access.
- SQS keeps each event through a dispatcher restart or a Svix outage.

**Negative:**
- Delivery stays at least once, and a standard queue can reorder events.
- The fake can pass where AWS fails, until the Mac check runs.

**Risks:**
- The fake drifts from the SQS protocol. The risk register tracks it as R-001.

## Related ADRs

- ADR-0010 - related-to
- ADR-0011 - related-to
