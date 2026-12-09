---
title: "Risk Register - API events on Amazon EventBridge"
summary: "Risks specific to the EventBridge events slice."
status: "active"
version: "0.3.0"
---
# Risk Register - API events on Amazon EventBridge

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Version:** 0.3.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | operational | A process exit or crash loses the events still in the outbox | medium | medium | `app.close()` drains once with a 2 s limit. ADR-0010 accepts the loss on a crash for a local proof | open |
| R-002 | technical | The local fake drifts from the real `PutEvents` protocol, so CI passes and AWS fails | medium | medium | The fake checks the `X-Amz-Target` header and the request shape. The Mac check in REQ-006 runs against a real bus | open |
| R-003 | security | An event body with a fake customer name or email reaches the logs | low | medium | The drainer logs ids, types, and counts only. A unit test in REQ-003 reads the log stream | open |
| R-004 | technical | An event schema drifts from the response shape in `openapi.yaml` | medium | high | A unit test validates each emitted event, and the system test validates each `Detail` at the fake | open |
| R-005 | security | An AWS credential lands in the repo or the test config | low | high | The SDK default chain reads credentials on the Mac only. Tests use the dummy pair `test` and `test` against the fake. The P3 secret scan runs on the diff | open |
| R-006 | technical | The SDK signs requests and refuses to run without credentials or a region in CI | medium | low | The Playwright config sets dummy static credentials and `eu-west-2` for the server process only | open |
| R-007 | technical | A slow or hung EventBridge call stalls the drainer, so the outbox grows without limit | low | medium | Each call has a 5 s timeout. The outbox holds at most 10,000 events and logs a drop of the oldest at error level | open |

## Assumptions Logged as Risks

| ID | Assumption | Impact if Wrong | Status |
|----|-----------|----------------|--------|
| A-001 | A local HTTP fake of the `PutEvents` JSON protocol is close enough for CI | The Mac check fails, and the fake needs the missing detail | open |
| A-002 | The SDK accepts static dummy credentials with an `endpoint` override | Tests set a custom credential provider in code | open |
