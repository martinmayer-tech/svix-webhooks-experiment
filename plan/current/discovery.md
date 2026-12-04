---
title: "Discovery - 0000002-platform-skeleton"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000002-platform-skeleton

> Created at the start of discovery (P0), before the first coaching question, in every adoption mode.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.
> Unreadable signal: say so, and coaching proceeds.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `greenfield` |
| Detection signal | `No external-versioning override, no plan/_archive/, no docs/about.md, and src/ holds only README.md` |
| Git pre-flight | `feat/0000002-platform-skeleton cut from claude/ecstatic-hypatia-h904n8 at ba1ea7d. The chart Run model names this base, so no main check applies` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Greenfield

- Repo instructions (`ravintio-overrides/instructions/`): None. The folder does not exist.
- Version baseline: `0.1.0`
- Product manifest: `product.yml` is absent. The chart and the backlog entry name the id `svix-webhooks-experiment`, so the step writes it.
- Initiative: 0000001, step 1, feature `0000002-platform-skeleton`, backlog entry `0000003`, bump `minor`, lane `platform`.
- Approved dependencies for step 1: `typescript`, `tsx`, `eslint`, `typescript-eslint`, `vitest`, `pino`, `@opentelemetry/api`, `@opentelemetry/sdk-node`, `@opentelemetry/auto-instrumentations-node`, `@opentelemetry/exporter-trace-otlp-http`, and the services `postgres:16`, `apache/kafka`, `svix/svix-server`, `redis:7`, `jaegertracing/all-in-one`.
- Schema changes for step 1: none.
- Criterion for step 1: every Compose service reports healthy within 120 seconds once images are present, checked local and CI.
- Queue items naming step 1: none.
- Local tools: Node 22, npm, Docker with Compose, Go, Python, Java.
- Existing CI: none. `.github/` does not exist.
