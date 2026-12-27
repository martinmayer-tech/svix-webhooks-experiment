---
title: "Discovery - 0000057-rate-limits"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000057-rate-limits

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, cut from `origin/main` at `d9d4e78` after PR 18 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.14.0`, policy `max-component-version`.
- Roadmap row 16: `core-api`, the portal, and the BFF answer 429 to a caller over its limit.
- `ravintio-north-star/standards/api-design-standards.md` line 52 needs rate limits on every public endpoint. No service has one.
- No OpenAPI contract lists a 429 reply.
- `core-api` checks its key in an `onRequest` hook, in memory. The portal reads Svix once for each partner token of the right form. The receiver checks auth inside its `POST /webhooks` handler and in an `onRequest` hook for its reads. The BFF has no auth.
- Each service sets `HOST` to loopback by default. No service sits behind a proxy in this repo.

## Probes

`P-guess.mts` in the scratchpad gave these numbers on 2026-12-27:

| Probe | Result |
|-------|--------|
| 3,000 wrong `core-api` keys | 3,000 replies of 401 in 306 ms. No reply slowed or refused the caller |
| 1,000 fake partner tokens of the right form | 1,000 replies of 401 and 1,000 Svix reads |

## Environment probes

- Docker runs `pg` and `svix` on the host network. Svix answers on `127.0.0.1:8071`.
- This session has no link to the human's Mac.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog

- 0000029 (rate limit `core-api`) serves this row in full.
- 0000040 S-002 (portal auth routes) and 0000042 S-005 (receiver and BFF) serve this row in part.
- Every other entry serves a later row, or needs a pack change.
