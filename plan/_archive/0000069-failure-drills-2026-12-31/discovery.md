---
title: "Discovery - 0000069-failure-drills"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000069-failure-drills

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Eleven components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, records commits ahead of `origin/main` at `f2e1f40` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.27.0`, policy `max-component-version`.
- Roadmap row 29 asks that each service stops under load at 1,000 partners, that it loses no event, and that the docs state the capacity.
- Row 27 left one gap: the dispatcher deletes an event that it refuses.
- `src/aws-hosting/tests/system/fargate.ts` runs the containers of the templates, so a drill can stop any of them.

## Trial drill

The agent ran a drill outside the repo. It used the real containers, 1,000 partners with one endpoint each, and writes through `core-api`.

| Run | Stops | Accepted writes | Events that reached every partner |
|-----|-------|-----------------|-----------------------------------|
| Stops between bursts | hub, API, database, and queue store | 37 | 37 |
| Stops in the middle of a burst | hub 3 times, database 2 times, queue store 2 times | 143 | 97 |

Of the other 46 writes, 6 events reached a part of the partners, and 40 reached nobody. The dispatch queue and the dead-letter queue were both empty.

## Cause, from a probe

- Svix stores a message, and then puts it on its own queue. A fault between the two leaves a stored message that no one sends.
- Svix answers the next try with 409. The dispatcher reads a 409 as sent, and deletes the event.
- `GET /app/{app}/msg/{event}/endpoint/` lists the state of each endpoint for a message. It is empty for a message that Svix never tried.
- A resend of such a message works, with the same `svix-id`. If the partner refuses it, Svix makes no automatic try after it.
- The queue store takes each waiting message with it when it fails. The dispatcher has deleted its event by then.

## Backlog

- All six entries stay. None of them concerns a lost event.
