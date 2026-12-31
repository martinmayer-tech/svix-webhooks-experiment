---
title: "ADR 0063: svix keeps its queue in Valkey on AWS"
summary: "A restart of Svix then loses no waiting retry. Local set-ups keep the memory queue."
status: "accepted"
component: "aws-hosting"
version: "0.25.0"
---
# ADR-0063 - Svix keeps its queue in Valkey on AWS

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Component:** aws-hosting
**Decided by:** agent
**File:** `docs/adr/0063-valkey-svix-queue.md`
**Date:** 2026-12-31T12:24:28Z

## Context

Svix waits up to hours between two attempts. In a probe, a restart lost the waiting retry with the memory queue. With a Valkey 8 queue, the retry arrived after the restart. The north star allows no database besides the one that Svix needs.

## Decision

- On AWS, Svix uses an Amazon ElastiCache for Valkey node for its queue and cache, over TLS.
- Valkey serves Svix only. No service of this repo reads or writes it, so the database limit stands.
- One node takes calls from the hub task only. It has no password, because the address would then hold a secret that CloudFormation can not build safely.
- PostgreSQL 16 on Amazon RDS holds the Svix data. Svix reads the password from `PGPASSWORD`, apart from the address.
- CI and local runs keep the memory queue.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Memory queue | Nothing more to run | A restart loses each waiting retry | The goal is a partner who misses nothing |
| Amazon MQ for RabbitMQ | A durable queue, and no database at all | Svix documents Redis as the usual choice | The agent has proof for Valkey only |
| A larger group with a second node | Survives the loss of a node | Twice the cost | The partner can replay from the portal (ADR-0055) |

## Affected Components

| Component | Impact |
|-----------|--------|
| aws-hosting | One node and one subnet group |

## Consequences

**Positive:**
- A deploy or a crash of the hub task loses no retry.

**Negative:**
- One more AWS resource to pay for.

**Risks:**
- A lost node loses the waiting retries. The partner sees them as failed and replays them.

## Related ADRs

- ADR-0015 - extends
- ADR-0061 - related-to
