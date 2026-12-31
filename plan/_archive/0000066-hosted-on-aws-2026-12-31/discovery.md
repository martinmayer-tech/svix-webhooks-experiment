---
title: "Discovery - 0000066-hosted-on-aws"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000066-hosted-on-aws

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, two records commits ahead of `origin/main` at `14f0ba5` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.23.0`, policy `max-component-version`.
- Roadmap row 25 asks for production builds, containers, infrastructure as code, and a trusted proxy address setting.
- Each service starts through `tsx`, a development tool at the repo root. No build step and no `Dockerfile` exist.
- Each service reads its contract, its page, and the event schemas from disk at start. The paths are relative to the source file.
- Four services count callers by `request.ip`. Behind a load balancer, that is the address of the balancer, so all callers share one count (ADR-0045).
- No service reads `request.host`, `request.hostname`, or `request.protocol`. The BFF checks the raw `Host` header.
- Each service refuses an address beyond loopback without a certificate (ADR-0047).
- `core-api` keeps its outbox in a file, with a Unix socket beside it (ADR-0048).

## Probes

| Question | Answer |
|----------|--------|
| Does one bundled file run `core-api` with no `node_modules`? | Yes. `esbuild` 0.28.2 made a 3.3 MB file. It served `/health`, answered 400, and stopped with exit 0 on `SIGTERM` |
| How large are the bundles? | 1.9 MB to 3.3 MB |
| Is a small base image within reach? | Yes. `gcr.io/distroless/nodejs22-debian12:nonroot` holds Node 22.22.0, runs as user 65532, and has no shell |

## Environment probes

- Docker 29.9.3 runs here, with Svix v1.105.0, PostgreSQL 16, and the ADOT collector on the host network.
- This session has no AWS account and no link to the human's Mac.

## Backlog

- 0000042 S-011: both partner services start through `tsx`. This row closes it.
- The other entries concern hardening that this row does not touch.
