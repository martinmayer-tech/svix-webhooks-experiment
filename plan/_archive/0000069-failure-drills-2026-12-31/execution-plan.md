# Execution Plan - Failure drills

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000069-failure-drills
**Version:** 0.28.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-2901-kept-events.md](requirements/req-2901-kept-events.md) | A refused event stays |
| [req-2902-true-delivery.md](requirements/req-2902-true-delivery.md) | A 409 is no proof |
| [req-2903-archive.md](requirements/req-2903-archive.md) | A replay sends what is missing |
| [req-2904-drill.md](requirements/req-2904-drill.md) | Each part stops under load |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-2901 AC-1, AC-2, AC-3 |
| AC-2 | REQ-2902 AC-1 to AC-4, REQ-2903 AC-1, AC-2, REQ-2904 AC-1 |
| AC-3 | REQ-2904 AC-2 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Reliability | Accepted writes that miss a partner after a drill | 0 | REQ-2904 AC-1 |
| NFR-002 | Scale | Partners with one endpoint each | 1,000 | REQ-2904 AC-1 |

## API Summary

No route of this repo changes.

## Data Model Summary

No stored data changes shape.

## Component Interactions

```mermaid
flowchart LR
    A[core-api] --> B[EventBridge bus]
    B --> R[Archive, 14 days]
    B --> Q[SQS queue]
    R -->|replay by the operator| Q
    Q --> D[webhook-dispatcher]
    D -->|create, and a check after a 409| S[Svix]
    S --> P[Partners]
    Q -->|after 20 tries| L[Dead-letter queue]
    L -->|redrive by the operator| Q
```

## Test impact

The scan grepped the test folders for `event rejected`, `no application`, `skipped`, `invalid`, and `409`.

| Cause | Test | Unit |
|-------|------|------|
| A refused event stays | `test-req-302-sqs-consumer.test.ts`, `test-req-2205-routed-dispatch.test.ts` | U1-kept-events |
| A 409 needs a check | `test-req-303-svix-sender.test.ts` | U2-repair |
| The lost-events filter gets shorter | `test-req-2702-alarms.test.ts`, `req-2603-local-proof.spec.ts` | U1-kept-events |

## Branch-point reads

Base: `origin/main` at `f2e1f40`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/webhook-dispatcher/src/consumer.ts | f2e1f40 | U1-kept-events |
| src/webhook-dispatcher/src/sender.ts | f2e1f40 | U2-repair |
| src/webhook-dispatcher/src/svix-api.ts | f2e1f40 | U2-repair |
| src/aws-hosting/templates/system.yaml | f2e1f40 | U3-archive |
| src/aws-hosting/tests/system/fargate.ts | f2e1f40 | U4-drill |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-kept-events | none | src/webhook-dispatcher/, src/aws-hosting/ | 1 | The repair uses the same outcomes | none |
| U2-repair | U1-kept-events | src/webhook-dispatcher/ | 2 | The replay needs the repair | Svix server |
| U3-archive | U2-repair | src/aws-hosting/, docs/ | 3 | The drill replays the archive | none |
| U4-drill | U3-archive | src/aws-hosting/ | 4 | It runs the finished system | Docker network |
| U5-docs | U4-drill | docs/, component docs, product.yml | 5 | It states the measured numbers | none |

The agent builds all five units in its own context, because each one needs the one before.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | The cloud machine is larger than the AWS tasks | The capacity on AWS is lower than the docs say |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
