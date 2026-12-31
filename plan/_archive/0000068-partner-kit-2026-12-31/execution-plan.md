# Execution Plan - Partner kit

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000068-partner-kit
**Version:** 0.27.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-2801-developer-page.md](requirements/req-2801-developer-page.md) | One public page with every event |
| [req-2802-samples.md](requirements/req-2802-samples.md) | Four receivers that check signatures |
| [req-2803-first-webhook.md](requirements/req-2803-first-webhook.md) | A verified webhook within 15 minutes |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-2801 AC-1, AC-2, AC-3 |
| AC-2 | REQ-2802 AC-1, AC-2, AC-3, AC-4 |
| AC-3 | REQ-2803 AC-1, AC-2, AC-3 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Usability | Time to the first verified webhook | 15 minutes | REQ-2803 AC-3 |
| NFR-002 | Security | Bad deliveries that a sample accepts | 0 | REQ-2802 AC-2 |

## API Summary

| Route | Auth | Reply |
|-------|------|-------|
| `GET /developers` | none | The page |
| `GET /developers.css` | none | The style |
| `GET /developers/schemas/{file}` | none | One event schema |
| `GET /developers/samples/{file}` | none | One sample |

## Data Model Summary

No stored data changes shape.

## Component Interactions

```mermaid
flowchart LR
    E[api-events schemas] -->|at start| P[partner-portal]
    D[Partner developer] -->|/developers| P
    D -->|token: register, test event| P
    P --> S[Svix] -->|signed delivery| R[Sample receiver]
```

## Test impact

The scan grepped the test folders for `openapi.yaml`, `app.js`, and `public`.

| Cause | Test | Unit |
|-------|------|------|
| Four routes join the contract | The contract parity test of the portal | U2-page |
| Files join the image | The image tests of `service-images` | U2-page |

## Branch-point reads

Base: `origin/main` at `339889e`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/partner-portal/src/app.ts | 339889e | U2-page |
| src/partner-portal/public/index.html | 339889e | U2-page |
| src/partner-portal/openapi.yaml | 339889e | U2-page |
| src/partner-portal/tests/system/support.ts | 339889e | U3-first-webhook |
| docs/operations-guide.md | 339889e | U3-first-webhook |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-samples | none | src/partner-portal/public/samples/, src/partner-portal/tests/ | 1 | The page links to the samples | none |
| U2-page | U1-samples | src/partner-portal/ | 2 | The proof follows the page | none |
| U3-first-webhook | U2-page | src/partner-portal/tests/, docs/ | 3 | It runs the finished page | Svix server |
| U4-docs | U1-samples, U2-page, U3-first-webhook | docs/, src/partner-portal/docs/, product.yml | 4 | It describes the finished code | none |

The agent builds all four units in its own context, because each one needs the one before.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | A partner can give its receiver a public HTTPS address | The quick start stops at that step |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
