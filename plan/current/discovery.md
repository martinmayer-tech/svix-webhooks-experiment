---
title: "Discovery - 0000070-aws-infrastructure"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000070-aws-infrastructure

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Ten components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, one records commit ahead of `origin/main` at `8ece74d` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.24.0`, policy `max-component-version`.
- Roadmap row 26 asks for one template set that runs every service, Svix, and the collector on AWS, with checks that need no AWS account.
- Six images exist (ADR-0059). Each one needs a certificate file to listen beyond loopback (ADR-0047).
- The dispatcher and the portal refuse a clear-text Svix address beyond loopback. Svix serves no TLS.
- `core-api` and the portal must each run as one process (ADR-0048, ADR-0057).
- A receiver needs the signing secret of its endpoint, which exists only after the partner registers it.

## Probes

| Question | Answer |
|----------|--------|
| Does a waiting retry survive a Svix restart? | With the memory queue, no. With a Valkey 8 queue, yes: the third attempt came at 27.8 s, after the restart |
| Does Svix take a TLS Redis address? | Yes, and it checks the certificate |
| Can Svix take its database password apart from the address? | Yes, from `PGPASSWORD`. A wrong value failed with code 28P01 |
| Can Svix require TLS to PostgreSQL? | Yes. `sslmode=require` failed against a server with no TLS |
| Can user 65532 write to a shared task volume? | Yes, when the image holds the folder with that owner and a `VOLUME` line |
| Does the collector take its config as text? | Yes, from `AOT_CONFIG_CONTENT` |

## Facts from AWS and Svix documents

An agent read search extracts of the AWS pages, because this session cannot open them.

- A load balancer does not check the certificate of a target.
- One ECS service takes up to five target groups. A Fargate stop time is 120 s at most.
- A container can wait for another container to end with exit code 0.
- No source says that Amazon EFS takes Unix sockets. The outbox guard needs one (ADR-0048).
- No source confirms a secret reference inside another secret. The design avoids it.

## Environment probes

- Docker runs here. `cfn-lint` 1.64.0 installs from PyPI and holds the AWS resource schemas.
- This session has no AWS account of the human. The environment holds AWS variables that no run uses.

## Backlog

- No entry concerns the AWS templates. All seven stay.
