---
title: "Discovery - 0000018-walking-skeleton"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000018-walking-skeleton

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `greenfield` |
| Detection signal | `src/` holds only `README.md`, and `plan/_archive/` is absent |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, the one push branch this host allows. It holds the north-star and roadmap commits on top of `origin/main`. No earlier roadmap feature exists to merge. |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Greenfield

- Repo instructions (`ravintio-overrides/instructions/`): None. The folder is absent.
- Version baseline: `0.1.0`
- `product.yml`: absent. Discovery derives the id `svix-webhooks-experiment` from the repo name.
- `docs/about.md`: absent.
- Hooks: `.claude/settings.json` registers `gate-write`.
- Toolchain: Node 22.23.5, npm 10.9.9, Playwright 1.63.0 with Chromium under `/opt/pw-browsers`. The npm registry is reachable.
- Docker: the session has the client, but no daemon runs in the cloud session.
- AWS: no credentials in the session. EventBridge and CloudWatch checks must run on the Mac.
- CI: `.github/workflows/ravintio.yml` runs the pack checks only. It has no build or test job yet.
- Stale state: `node_modules/` holds links to `src/local-stack` and `src/platform-telemetry`, which do not exist. They come from an earlier run, and git ignores them.
- Backlog: eight entries from the old Kafka initiative. The build log records each pickup decision.
