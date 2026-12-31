---
title: "Discovery - 0000065-endpoint-control"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000065-endpoint-control

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, one records commit ahead of `origin/main` at `1d9c847` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.22.0`, policy `max-component-version`.
- Roadmap row 24: a partner changes the URL and event types, rotates the signing secret, and turns an endpoint back on.
- The portal registers, reads, and deletes an endpoint, and replaces its auth option. It cannot change anything else.
- The page tells the partner of a disabled endpoint to delete it and register it again. That loses the log and the signing secret.
- The page never shows the signing secret. A partner needs an API client to read it.

## Probes

The agent called Svix v1.105.0 on this machine.

| Question | Answer |
|----------|--------|
| Does one call change some fields and keep the rest? | Yes. `PATCH` keeps each field that the body leaves out |
| How does an endpoint go back to all event types? | `eventTypes: null`. An empty list gives 422 |
| Where does the automatic retry of an older message go after a URL change? | To the new URL, with the stored auth headers |
| What does a rotation return? | 200 with the new key, in one call |
| What signs a delivery after a rotation? | Both keys for 24 hours, as two signatures in one header |
| Does a rotation have a limit? | Yes. The eleventh inside 24 hours gives 400 `limit_reached` |
| Does an endpoint get the events of its time off after it is on again? | No. `recover` does not send them either, since no attempt exists |
| Does Svix name the stored headers? | Yes. It hides the values of the sensitive ones |
| When does Svix turn an endpoint off itself, and what happens at the next failure? | Not proven. A run with a short setting did not turn it off |

## Environment probes

- Docker runs Svix v1.105.0, PostgreSQL 16, and the ADOT collector on the host network.
- This session has no link to the human's Mac.

## Backlog

- 0000054 S-003 and S-004 concern the auth route, which this row does not change.
- 0000056 names endpoints from before the host check. This row checks the URL again on a change and on a re-enable only.
