---
title: "ADR 0029: A test-only end-to-end workspace that starts every service as a child process"
summary: "A new end-to-end workspace holds the full-flow and edge-case Playwright specs and the Mac guide check. Its support runs fake AWS in the test process. It starts the six services, four receivers, and four BFFs as child processes with a filtered environment."
status: "accepted"
component: "end-to-end"
version: "0.9.0"
---
# ADR-0029 - A test-only end-to-end workspace that starts every service as a child process

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000025-end-to-end-proof
**Component:** end-to-end
**Decided by:** agent
**File:** `docs/adr/0029-end-to-end-test-workspace.md`
**Date:** 2026-12-20T19:06:45Z

## Context

The north star quality bar asks for Playwright tests of everything that can run end to end. Each workspace's system spec proves one hop. No spec drives one chain from a `core-api` write to a row in the partner site. The full flow needs fake AWS, six services, four receivers, four BFFs, and the local Svix server. The REQ-805 support already starts six services with `node --import tsx` and a filtered environment. ADR-0020 sets one receiver and one BFF per partner, so four auth types need four receivers and four BFFs. The design forbids service changes and new dependencies. No child may inherit an `AWS_` value.

## Decision

- A new npm workspace `@svix-webhooks-experiment/end-to-end` 0.9.0 lives at `src/end-to-end/`. It ships no service and owns no data.
- Its `test:system` script runs Playwright with one worker and no retries. Its `test` script runs Vitest for the Mac guide check.
- It has no runtime dependency. It uses the root dev dependencies only: `@playwright/test`, `tsx`, `vitest`, and `typescript`.
- `tests/system/support.ts` starts each process with `node --import tsx` from the owning workspace's folder. It follows the REQ-805 support: a filtered environment, the dummy AWS pair `test`/`test`, output kept in memory, and a stop by pid.
- The support imports fake AWS from `src/webhook-dispatcher/tests/system/fake-aws.ts`. It runs in the test process, and the workspace keeps no copy.
- Each spec file starts its own stack in `beforeAll` and stops it in `afterAll`. The suite holds two spec files, so it starts the stack twice.
- The workspace takes ports 3800 to 3830 and 4040, which no other workspace uses.
- Tracing stays off. REQ-805 owns the trace checks.
- The plan names two new terms. "Flow time" is the time from a `core-api` reply to the first BFF read that lists the event. A "sentinel write" is a valid write after a fault. Once its event reaches a BFF, the spec checks the full list at that BFF.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Put the spec in an existing service workspace, such as `partner-site` or `tracing` | No new workspace or manifest | One component's tests would start and judge five others. Its manifest and test counts would mix in a cross-hop proof it does not own | Blurs ownership. The `tracing` suite also runs with a collector, which this flow must not need |
| A Docker Compose stack of all services | Close to a deployed shape. One command starts it | Needs a Dockerfile per service, which no service has. Adds images to CI and the Mac. Hides child output from the spec | Adds build artefacts and a new runtime path that the north star does not ask for |
| Playwright `webServer` entries | Built into the runner | Passes the whole runner environment to each child, so an `AWS_` value would leak. The receiver needs a signing secret that exists only after registration | Breaks the credential rule and the start order |
| A test-only workspace with child processes | Reuses the REQ-805 pattern. One owner for the cross-hop proof. No new dependency | A second support file starts services, beside the REQ-805 one | Chosen |

## Affected Components

| Component | Impact |
|-----------|--------|
| end-to-end | New test-only workspace with the specs, the support, and the guide check |
| core-api, webhook-dispatcher, partner-portal, partner-receiver, partner-bff, partner-site | Started as children through their public APIs. No code change |
| webhook-dispatcher | Its fake AWS test file gains a second importer |

## Consequences

**Positive:**
- One component owns the whole-chain proof, and its manifest names what it covers.
- The suite joins the existing CI `test:system` step with no workflow change.
- A failed start shows the child's own output in the test report.

**Negative:**
- The suite starts its stack twice, with 12 child processes for REQ-901 and 11 for REQ-902. This adds CI time.
- The support repeats part of the REQ-805 support, since the two suites need different ports and environments.
- A change to fake AWS in the dispatcher workspace can break this suite.

**Risks:**
- A port in the 3800 range may clash with a later workspace. The component manifest lists the ports, so a later plan can check them.

## Related ADRs

- ADR-0002 - depends-on
- ADR-0011 - depends-on
- ADR-0013 - depends-on
- ADR-0015 - depends-on
- ADR-0019 - depends-on
- ADR-0020 - depends-on
- ADR-0028 - related-to
