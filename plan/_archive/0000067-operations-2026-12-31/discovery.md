---
title: "Discovery - 0000067-operations"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000067-operations

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Eleven components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, one records commit ahead of `origin/main` at `17d513d` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.25.0`, policy `max-component-version`.
- Roadmap row 27 asks for alarms, dashboards, and a dead-letter queue with redrive. It also closes the open tracing findings.
- `system.yaml` holds a dead-letter queue. Nothing watches it, and no document says how to empty it.
- An event lands there after 20 failed receives, which take about 10 minutes.
- The services write JSON log lines with a level and fixed messages. The dispatcher logs the counts of each batch.
- A `traceparent` with the flag `00` hides the request, because the SDK follows the flag of the caller (0000045 S-001).
- Every service uses the caller's trace id. The BFF and the receiver share a trace that way.

## Facts from AWS documents

The agent read search extracts, because this session cannot open the AWS pages.

- `StartMessageMoveTask` moves messages out of a dead-letter queue, but only when its sources are Amazon SQS queues. It takes another queue as the destination.
- A failed EventBridge delivery puts the event in the dead-letter queue, with the reason in the message attributes.
- A log metric filter can match one JSON field and take its value from another.
- `DatabaseMemoryUsagePercentage` reports the memory of a Valkey node, by `CacheClusterId`.

## Environment probes

- Docker runs here, and the stand-ins of row 26 answer for AWS. `cfn-lint` runs with no account.
- This session has no AWS account of the human. The environment holds AWS variables that no run uses.

## Backlog

- 0000045 holds the tracing findings that this row names. Pull it in.
- The other six entries stay.
