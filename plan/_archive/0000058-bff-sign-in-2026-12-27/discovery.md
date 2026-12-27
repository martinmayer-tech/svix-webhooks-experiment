---
title: "Discovery - 0000058-bff-sign-in"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000058-bff-sign-in

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, cut from `origin/main` at `feccbc0` after PR 19 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.15.0`, policy `max-component-version`.
- Roadmap row 17: a partner signs in before the site shows any webhook, and the BFF refuses a foreign `Host`.
- ADR-0023 left the BFF with no sign-in and made loopback its only guard. ADR-0024 has the page call the BFF across origins with no credentials.
- One partner runs one BFF, so a BFF holds one partner's events (ADR-0020).
- The portal page already signs in with a pasted token. It holds the token in memory only.
- The receiver and `core-api` compare SHA-256 digests in constant time, and count 20 wrong credentials per address (ADR-0045).

## Probes

`P-probe.mts` in the scratchpad gave these replies on 2026-12-27:

| Probe | Result |
|-------|--------|
| `GET /v1/summary` with no credential | 200 with the partner's counts |
| The same call with `Host: evil.example` | 200 with the partner's counts |
| A CORS preflight that asks for `authorization` | 404, so a browser page could not send a token today |

## Environment probes

- Docker runs `pg` and `svix` on the host network. Svix answers on `127.0.0.1:8071`.
- This session has no link to the human's Mac.
- The baseline passed in a clean clone: 1,260 unit and 82 system tests, exit 0.

## Backlog

- 0000042 S-001 (the `Host` check) serves this row. Its other findings stay for later rows.
- Every other entry serves a later row, or needs a pack change.
