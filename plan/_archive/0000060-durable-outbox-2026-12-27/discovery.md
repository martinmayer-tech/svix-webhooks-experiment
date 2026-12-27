---
title: "Discovery - 0000060-durable-outbox"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000060-durable-outbox

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, cut from `origin/main` at `05bf65f` after PR 21 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.17.0`, policy `max-component-version`.
- Roadmap row 19: `core-api` keeps each unsent event in a local file, so a crash loses none. No database joins the stack.
- `src/core-api/src/events/outbox.ts` holds the queue in memory. A crash loses it, and so does a stop during an outage after 2 s.
- The drainer drops an event after 5 failed calls. The waits add up to 3 s, so an outage of a few seconds also loses events.
- The products, orders, and customers stay in memory (ADR-0004). The kept events outlive them.
- Every event of a customer holds a name and an email address.

## Probes

`fs.mjs` in the scratchpad appended 2,000 lines of 900 bytes on 2026-12-27:

| Probe | p95 | Slowest |
|-------|-----|---------|
| Append with no sync | 0.003 ms | 0.65 ms |
| Append with `fdatasync` | 0.285 ms | 1.80 ms |

This disk belongs to a virtual machine. A real disk, or macOS, can take far longer for a sync.

## Environment probes

- Docker runs `pg` and `svix` on the host network.
- This session has no link to the human's Mac.

## Backlog

- 0000037 is this row.
- Every other entry serves a later row, or needs a pack change.
