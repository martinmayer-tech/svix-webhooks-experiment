# Execution Plan - Operations

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000067-operations
**Version:** 0.26.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-2701-trace-trust.md](requirements/req-2701-trace-trust.md) | No caller hides its request or joins it to another trace |
| [req-2702-alarms.md](requirements/req-2702-alarms.md) | Alarms with email, log metrics, and one dashboard |
| [req-2703-redrive.md](requirements/req-2703-redrive.md) | A guide for each alarm, and a redrive that delivers each event once |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-2702 AC-1, AC-2, AC-3 |
| AC-2 | REQ-2703 AC-1, AC-2, AC-3 |
| AC-3 | REQ-2701 AC-1, AC-2, AC-3 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Reliability | Lost events before an alarm | 1 | REQ-2702 AC-1 |
| NFR-002 | Quality | Log alarms in a healthy run | 0 | REQ-2702 AC-2 |
| NFR-003 | Reliability | Deliveries of one event after two redrives | 1 | REQ-2703 AC-2 |

## API Summary

No API changes.

## Data Model Summary

No stored data changes shape.

## Component Interactions

```mermaid
flowchart LR
    S[Services and Svix] -->|log lines| L[CloudWatch Logs]
    L -->|metric filters| M[CloudWatch metrics]
    Q[Queues, balancer, tasks, stores] --> M
    M --> A[Alarms] -->|email| O[Operator]
    M --> D[Dashboard] --> O
    O -->|move command| X[Dead-letter queue]
    X --> E[Dispatch queue] --> S
```

## Test impact

The scan grepped the test folders for `traceparent`, `createFakeAws`, and `guideStacks`.

| Cause | Test | Unit |
|-------|------|------|
| Every request sampled | `src/tracing/tests/unit/test-req-801-tracing-package.test.ts` and `test-req-804-log-correlation.test.ts` | U1-trace-trust |
| `AlarmEmail` has no default | `src/aws-hosting/tests/stack.ts` and the deploy guide | U2-alarms |
| A dead-letter queue in the fake | The dispatcher system tests keep a fake with no limit | U3-redrive |

## Branch-point reads

Base: `origin/main` at `17d513d`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/tracing/src/start.ts | 47ad832 | U1-trace-trust |
| src/tracing/src/plugin.ts | 47ad832 | U1-trace-trust |
| src/tracing/src/export-filter.ts | 47ad832 | U1-trace-trust |
| src/tracing/tests/system/support.ts | 47ad832 | U1-trace-trust |
| src/aws-hosting/templates/system.yaml | 17d513d | U2-alarms |
| src/aws-hosting/templates/partner.yaml | 17d513d | U2-alarms |
| src/aws-hosting/tests/stack.ts | 17d513d | U2-alarms |
| src/webhook-dispatcher/tests/system/fake-aws.ts | 47ad832 | U3-redrive |
| src/aws-hosting/tests/system/stand-ins.ts | 17d513d | U3-redrive |
| src/aws-hosting/tests/system/fargate.ts | 17d513d | U3-redrive |
| src/aws-hosting/tests/system/req-2603-local-proof.spec.ts | 17d513d | U3-redrive |
| docs/aws-guide.md | 17d513d | U4-docs |
| docs/mac-run-guide.md | 17d513d | U4-docs |
| docs/architecture-overview.md | 17d513d | U4-docs |
| docs/decisions-index.md | 17d513d | U4-docs |
| product.yml | 17d513d | U4-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-trace-trust | none | src/tracing/ | 1 | The images of the proof hold this package | none |
| U2-alarms | U1-trace-trust | src/aws-hosting/templates/, src/aws-hosting/tests/ | 2 | The proof reads the filters | none |
| U3-redrive | U2-alarms | src/webhook-dispatcher/tests/, src/aws-hosting/tests/, docs/operations-guide.md, docs/manifest/ | 3 | It runs the guide on the templates | Docker |
| U4-docs | U1-trace-trust, U2-alarms, U3-redrive | docs/, src/aws-hosting/docs/, src/tracing/docs/, src/webhook-dispatcher/docs/, product.yml | 4 | It describes the finished code | none |

The agent builds all four units in its own context, because each one needs the one before.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | The operator has an email address that takes AWS notices | Nobody hears an alarm |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
