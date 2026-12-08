---
title: "ADR 0011: publish with the AWS SDK EventBridge client behind a settings switch"
summary: "core-api uses @aws-sdk/client-eventbridge 3.1187.0, off by default, and tests point it at a local fake."
status: "proposed"
component: "core-api"
version: "0.3.0"
---
# ADR-0011 - Publish with the AWS SDK EventBridge client behind a settings switch

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0011-eventbridge-client-and-settings.md`
**Date:** 2026-12-08T20:45:02Z

## Context

The north star names Amazon EventBridge in place of Kafka. CI and this session have no AWS account. The Mac has one. `core-api` must start and pass every test with no AWS setting.

## Decision

- `core-api` adds `@aws-sdk/client-eventbridge` 3.1187.0, the latest stable release at registry.npmjs.org on 2026-12-08. P0 named 3.1186.0, and a newer release landed since.
- `EVENTS_PUBLISHER` selects the sink: `none` (default) or `eventbridge`.
- `eventbridge` needs `EVENT_BUS_NAME` and `AWS_REGION`. `EVENTBRIDGE_ENDPOINT` overrides the SDK endpoint.
- The client sets `maxAttempts: 1`. ADR-0010 gives every retry to the drainer.
- Credentials come from the SDK default chain. The repo and CI hold none. The system tests pass the dummy pair `test` and `test` to the server process.
- A bad setting stops the start with exit code 1 and a message that names the variable.
- A test-only fake in `tests/system/` speaks the `AWSEvents.PutEvents` JSON 1.1 protocol. The Mac run guide checks a real bus.
- No infrastructure as code in this row. The Mac guide creates and deletes the bus with the AWS CLI.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Sign and send `PutEvents` with `fetch` | No new dependency | Hand-written SigV4 signing is hard to get right | The official SDK owns signing |
| LocalStack in CI | Closer to AWS | Needs Docker, which this session lacks, and a large image in CI | A small fake plus the Mac check covers the gap |
| `aws-sdk` v2 | Familiar | End of support | Not a maintained release |
| AWS CDK for the bus | Repeatable infrastructure | A new tool chain and an AWS account in CI | Row 8 can add it if the proof needs it |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | New runtime dependency and four settings |
| docs/mac-run-guide.md | New EventBridge section |

## Consequences

**Positive:**
- Local work and CI need no cloud account.
- The same code path runs against the fake and a real bus.

**Negative:**
- The SDK adds a large dependency tree to `core-api`.
- The fake can pass where AWS fails, until the Mac check runs.

**Risks:**
- The fake drifts from the real protocol. The risk register tracks it as R-002.

## Related ADRs

- ADR-0006 - related-to
- ADR-0010 - related-to
