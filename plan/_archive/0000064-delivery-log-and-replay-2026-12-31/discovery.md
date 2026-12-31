---
title: "Discovery - 0000064-delivery-log-and-replay"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000064-delivery-log-and-replay

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, cut from `origin/main` at `10dae1d` after PR 26 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.21.0`, policy `max-component-version`.
- Roadmap row 23: the portal shows each attempt and its response, with retry, replay from a date, and a test event.
- The portal can register, read, and delete an endpoint. It shows nothing about a delivery.
- Svix keeps each attempt with its status code, response text, and time.
- The event schemas hold no example, so Svix refuses to make a test event.

## Probes

The agent called Svix v1.105.0 on this machine.

| Question | Answer |
|----------|--------|
| Does the attempt list page? | Yes. `iterator` is the last attempt id. A bad one gives 422 |
| Does an attempt name its event type? | No. Only the message holds it |
| What does a connection fault give? | Status code 0 and a short Svix text |
| Does a resend work for a disabled endpoint? | It gives 202 and delivers nothing |
| What does `recover` send? | Each message whose last attempt failed, from `since` on. A date over 14 days old gives 422 |
| Does `send-example` work? | It gives 400 until the event schema holds `examples`. Then one endpoint gets the example |
| Does `send-example` obey the event type filter? | Yes. It gives 200 and delivers nothing |
| Can one application reach the attempts of another? | No. Each call gives 404 or an empty page |

## Environment probes

- Docker runs Svix v1.105.0 and PostgreSQL 16 on the host network.
- This session has no link to the human's Mac.

## Backlog

- No open entry covers this gap.
