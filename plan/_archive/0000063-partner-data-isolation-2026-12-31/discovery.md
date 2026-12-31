---
title: "Discovery - 0000063-partner-data-isolation"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000063-partner-data-isolation

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, cut from `origin/main` at `c5c8308` after PR 25 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.20.0`, policy `max-component-version`.
- Roadmap row 22: each customer and order belongs to one partner. Its events and API records reach that partner only.
- The dispatcher lists every Svix application and sends each event to all of them (`src/webhook-dispatcher/src/sender.ts`).
- No record and no event in `core-api` names a partner.
- Every key in `CORE_API_KEYS` reads and writes every record.
- Customer email is unique across the whole store. A 409 therefore tells one caller that another caller's customer exists.
- The portal makes the partner id. It is the id of the Svix application, in the form `app_` plus letters and digits.
- The receiver checks each payload against the `api-events` schemas, which refuse an unknown field.

## Probes

None. The code answers each question.

## Environment probes

- Docker runs Svix v1.105.0 and PostgreSQL 16 on the host network.
- This session has no link to the human's Mac.

## Backlog

- No open entry covers this gap. The human's goal does.
