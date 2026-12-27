---
title: "Discovery - 0000062-portal-endpoint-safety"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000062-portal-endpoint-safety

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, cut from `origin/main` at `21bdd31` after PR 23 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.19.0`, policy `max-component-version`.
- Roadmap row 21: the portal refuses names that resolve to private addresses, marks a disabled endpoint, and never voids a token it could not replace.
- `isPrivateHost` reads the URL text only. A name such as `127.0.0.1.nip.io` passes.
- `PORTAL_ALLOW_HTTP` opens `http` and private hosts together.
- A reissue overwrites the token hash in one write. If the reply gets lost, nobody holds a token that works.
- `EndpointView` holds no `disabled` field.
- The portal and the BFF log the raw path and query. The dispatcher logs the route template.
- The dispatcher answers an odd router error with 404 and logs nothing.

## Probes

The agent called a real Svix v1.105.0 on 2026-12-27.

| Probe | Result |
|-------|--------|
| Patch application metadata | Svix replaces the whole map |
| Create an endpoint | The reply holds `disabled` |
| Description with a lone surrogate, U+0000, or U+0007 | Svix refuses with 422, so the partner gets 502 |
| Description with U+0085 | Svix stores it |

## Environment probes

- This session has no public DNS. Tests give the portal a fake lookup.
- This session has no link to the human's Mac.

## Backlog

- 0000040, 0000053, and 0000056 are this row.
- Every other entry needs a pack change.
