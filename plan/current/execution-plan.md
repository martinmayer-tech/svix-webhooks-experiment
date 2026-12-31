# Execution Plan - AWS infrastructure as code

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Version:** 0.25.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-2601-hosted-start.md](requirements/req-2601-hosted-start.md) | A task makes its own certificate, and the outbox guard uses a local disk |
| [req-2602-templates.md](requirements/req-2602-templates.md) | Three templates describe the registry, the system, and one partner |
| [req-2603-local-proof.md](requirements/req-2603-local-proof.md) | The described containers carry an event on local stand-ins |
| [req-2604-deploy-guide.md](requirements/req-2604-deploy-guide.md) | One guide leads from an empty account to a delivered webhook and back |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-2602 AC-1, AC-2, AC-3 |
| AC-2 | REQ-2601 AC-1, AC-2, and REQ-2603 AC-1, AC-2 |
| AC-3 | REQ-2604 AC-1, AC-2 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Quality | `cfn-lint` errors and warnings | 0 | REQ-2602 AC-1 |
| NFR-002 | Security | Ports that the internet reaches, beyond 443 and its redirect from 80 | 0 | REQ-2602 AC-2 |
| NFR-003 | Security | Secret values in a template or a plain setting | 0 | REQ-2602 AC-2 |
| NFR-004 | Reliability | Waiting retries that a Svix restart loses | 0 | REQ-2603 AC-2 |

## API Summary

No API changes.

## Data Model Summary

No stored data changes shape. `core-api` keeps its outbox file on Amazon EFS, and its guard socket on the task volume.

## Component Interactions

```mermaid
flowchart LR
    U[Partner or operator] -->|HTTPS| LB[Load balancer]
    LB --> A[API task: core-api]
    LB --> H[Hub task: portal, dispatcher, Svix]
    LB --> P[Partner task: receiver, BFF, site]
    A --> F[Amazon EFS outbox]
    A --> E[Amazon EventBridge]
    E --> Q[Amazon SQS]
    H --> Q
    H --> D[RDS PostgreSQL and Valkey, for Svix]
    H -->|webhook over HTTPS| LB
    A & H & P --> X[AWS X-Ray and CloudWatch Logs]
```

## Test impact

The scan grepped the test folders for `takeFile`, `.sock`, and `health-check.mjs`.

| Cause | Test | Unit |
|-------|------|------|
| New file in each bundle folder | `src/service-images/tests/unit/test-req-2501-production-build.test.ts` lists the files | U1-hosted-start |
| Optional guard folder | The outbox tests of `core-api` keep their default | U1-hosted-start |

## Branch-point reads

Base: `origin/main` at `8ece74d`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/service-images/Dockerfile | 8ece74d | U1-hosted-start |
| src/service-images/src/build.ts | 8ece74d | U1-hosted-start |
| src/service-images/src/images.ts | 8ece74d | U1-hosted-start |
| src/service-images/tests/unit/test-req-2501-production-build.test.ts | 8ece74d | U1-hosted-start |
| src/core-api/src/server.ts | 8ece74d | U1-hosted-start |
| src/core-api/src/events/settings.ts | 0fb2c88 | U1-hosted-start |
| src/core-api/src/events/outbox-file.ts | 0fb2c88 | U1-hosted-start |
| package.json | 8ece74d | U2-templates |
| package-lock.json | 8ece74d | U2-templates |
| .gitignore | 8b8c574 | U2-templates |
| .github/workflows/ci.yml | 47ad832 | U2-templates |
| src/service-images/component.yml | 8ece74d | U4-guide-and-docs |
| src/core-api/component.yml | 8ece74d | U4-guide-and-docs |
| docs/mac-run-guide.md | 14f0ba5 | U4-guide-and-docs |
| docs/architecture-overview.md | 8ece74d | U4-guide-and-docs |
| docs/dependency-graph.md | 8ece74d | U4-guide-and-docs |
| docs/component-registry.md | 8ece74d | U4-guide-and-docs |
| docs/decisions-index.md | 8ece74d | U4-guide-and-docs |
| product.yml | 8ece74d | U4-guide-and-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-hosted-start | none | src/service-images/, src/core-api/src/, src/core-api/tests/unit/ | 1 | The templates name this command and setting | Docker |
| U2-templates | U1-hosted-start | src/aws-hosting/templates/, src/aws-hosting/tests/unit/, src/aws-hosting/src/, package.json, package-lock.json, .gitignore, .github/workflows/ci.yml | 2 | The proof reads the templates | none |
| U3-local-proof | U2-templates | src/aws-hosting/tests/system/ | 3 | It runs what the templates say | Docker |
| U4-guide-and-docs | U1-hosted-start, U2-templates, U3-local-proof | src/aws-hosting/component.yml, src/aws-hosting/docs/, docs/, product.yml, src/service-images/docs/, src/core-api/docs/ | 4 | It describes the finished code | none |

The agent builds all four units in its own context, because each one needs the one before.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | The human has a public domain in Amazon Route 53 | The certificate needs records that the operator adds |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
