---
title: "ADR 0062: a task makes its own certificate when it starts"
summary: "A start container writes a self-signed pair to a volume of the task. The outbox guard also moves there."
status: "accepted"
component: "service-images"
version: "0.25.0"
---
# ADR-0062 - A task makes its own certificate when it starts

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Component:** service-images, core-api
**Decided by:** agent
**File:** `docs/adr/0062-certificate-at-start.md`
**Date:** 2026-12-31T12:24:28Z

## Context

An image listens beyond loopback only with a certificate file (ADR-0047). Amazon ECS gives a container settings and no files. An Application Load Balancer calls a target over TLS and does not check its certificate. The outbox guard of `core-api` is a Unix socket beside the outbox file (ADR-0048), and no AWS document says that Amazon EFS takes one.

## Decision

- Each image holds `bin/make-certificate.mjs`. It writes a self-signed P-256 certificate and its key to `TLS_CERT_FILE` and `TLS_KEY_FILE`.
- Each task runs it first in a container of its own. The other containers wait for its exit code 0.
- The pair lives on a volume of the task and goes with it. Each start makes a new key.
- The certificate names `localhost` and `127.0.0.1` only, so a client inside the task can check it.
- The code builds the certificate from `node:crypto` keys and a few DER bytes. It adds no package.
- `EVENT_OUTBOX_GUARD_FOLDER` moves the guard socket to a local folder. Unset keeps it beside the file.
- The guard then covers one host only. The deploy rule of ADR-0061 keeps a second task away.
- This amends ADR-0048.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A certificate in AWS Secrets Manager | The operator picks the key | A start step must still write it to a file, and someone must renew it | It protects no more, because the balancer checks nothing |
| Clear text behind the balancer | No certificate | Breaks ADR-0047 | Partner data would cross the network in the clear |
| `openssl` in another image | No code of our own | One more image to pin and to renew | The service image can do it |
| The `selfsigned` package | Known code | Brings a large X.509 library into each image | The need is one fixed certificate |

## Affected Components

| Component | Impact |
|-----------|--------|
| service-images | One more command in each image |
| core-api | One optional setting |

## Consequences

**Positive:**
- No key leaves its task, and no one has to renew one.

**Negative:**
- The balancer can not tell a false container from a true one. The security groups do that.

**Risks:**
- A fault in our DER code stops every start. A test makes a pair and serves TLS with it.
- AWS documents disagree on whether a new task can start while the old one still stops. Two tasks would then write one outbox file. With the bus away at that moment, an event could be lost. A stop limit of 15 s makes the overlap unlikely.

## Related ADRs

- ADR-0047 - extends
- ADR-0048 - amends
- ADR-0061 - related-to
