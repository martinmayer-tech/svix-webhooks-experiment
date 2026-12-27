---
title: "Discovery - 0000061-dispatch-at-scale"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000061-dispatch-at-scale

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, cut from `origin/main` at `0fb2c88` after PR 22 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.18.0`, policy `max-component-version`.
- Roadmap row 20: the dispatch delay p95 stays under 2 s at a measured partner count, and the docs state that count.
- `src/webhook-dispatcher/src/sender.ts` makes one Svix call per event and partner, with 8 calls in flight. No setting changes that number.
- The system tests leave their Svix applications behind. Backlog 0000039 names the delay that they add.

## Probes

The agent drove the dispatcher against a real Svix v1.105.0 on this machine of 4 cores, on 2026-12-27. The delay runs from the queue to the Svix message.

| Probe | Result |
|-------|--------|
| List 200 applications | 11 ms |
| Raw creates with 1, 8, 16, 32, and 64 in flight | 384, 1,722, 1,985, 2,270, and 2,166 per second |
| 100 partners with an endpoint each, 5 events a second | p95 119 ms |
| 100 partners with an endpoint each, 10 events a second | p95 303 ms |
| 200 partners with an endpoint each, 2 events a second | p95 229 ms |
| 500 partners, 2 events a second | p95 498 ms |
| 50 partners, 50 events at once | p95 1,568 ms |
| 100 partners, 50 events at once | p95 2,662 ms |

A proxy then added 20 ms to each Svix call, as a server on another host would. The probe sent 50 events at once to 50 partners.

| Calls in flight | p95 |
|-----------------|-----|
| 8 | 7,518 ms |
| 16 | 4,042 ms |
| 32 | 2,603 ms |
| 64 | 1,938 ms |

- On one machine, the Svix server sets the limit. More calls in flight gain little there.
- With a network between them, the 8 calls set the limit.
- The list call costs little, so a cached list gains nothing.

## Environment probes

- Docker runs `pg` and `svix` on the host network.
- This session has no link to the human's Mac.

## Backlog

- 0000039 is this row.
- Every other entry serves a later row, or needs a pack change.
