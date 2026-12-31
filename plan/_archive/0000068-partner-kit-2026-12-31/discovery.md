---
title: "Discovery - 0000068-partner-kit"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000068-partner-kit

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Eleven components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, one records commit ahead of `origin/main` at `339889e` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.26.0`, policy `max-component-version`.
- Roadmap row 28 asks for a developer site, an event catalogue, and signature-check samples. A partner then gets a verified webhook within 15 minutes.
- The portal has one page, which needs a token. It explains nothing about signatures, retries, or payloads.
- The portal already sends a test event, shows the signing secret, and lists each delivery.
- `api-events` holds one schema and one example for each of the 11 event types.
- The image builder copies `src/partner-portal/public/` and the event schemas into the portal image.
- The deploy guide adds a partner whose receiver runs on the same AWS account. No guide covers a partner with a receiver of its own.

## Facts from the Svix server

The agent read the default settings inside the image `svix/svix-server:v1.105.0`.

- A delivery waits 30 s for an answer.
- After a failure, Svix tries again after 5 s, 5 min, 30 min, 2 h, 5 h, 10 h, and 10 h.
- An endpoint that fails for 120 hours gets disabled.
- The hosted system changes none of these settings.

## Environment probes

- Node, Python, PHP, and Java run here. The CI runner image has them too, by its published list.
- This session cannot open a public tunnel, so no test covers that step.

## Backlog

- All six entries stay. None of them concerns what a partner reads.
