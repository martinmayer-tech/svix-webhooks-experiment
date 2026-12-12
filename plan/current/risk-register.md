---
title: "Risk Register - Svix webhook dispatch from EventBridge"
summary: "Risks specific to the Svix dispatcher slice."
status: "active"
version: "0.4.0"
---
# Risk Register - Svix webhook dispatch from EventBridge

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Version:** 0.4.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | The SQS fake drifts from the real protocol, so CI passes and AWS fails | medium | medium | The fake checks the `X-Amz-Target` header and the request shape. The Mac check in REQ-306 runs against a real queue | open |
| R-002 | operational | Svix server starts slowly or fails in CI | medium | low | Pin `svix/svix-server:v1.105.0` and wait on its health route before the tests | open |
| R-003 | security | A payload with a fake customer name or email reaches the logs | low | medium | The consumer logs ids, types, and counts only. A unit test in REQ-302 reads the log stream | open |
| R-004 | security | The Svix token or the JWT secret lands in the repo or a log | low | high | Tests sign a token from a secret made per run. Settings errors name the variable only. The P3 secret scan runs on the diff | open |
| R-005 | technical | One application fails and the others succeed, so a retry resends to all | medium | low | Svix refuses a repeat `eventId` with 409, which the sender counts as sent | open |
| R-006 | operational | A poison message cycles until the redrive policy moves it | low | low | The consumer deletes a body that fails its schema. The Mac guide sets `maxReceiveCount` 5 | open |
| R-007 | technical | Listing every application per batch grows with partner count | low | low | The sender keeps 8 calls in flight. A local run with 22 applications kept the p95 under 2 s. A later row can cache the list | open |

## Assumptions Logged as Risks

| ID | Assumption | Impact if Wrong | Status |
|----|-----------|----------------|--------|
| A-001 | A local HTTP fake of the SQS JSON protocol is close enough for CI | The Mac check fails, and the fake needs the missing detail | open |
| A-002 | Svix server v1.105.0 accepts the `svix` 2.11.2 calls | The system tests fail, and the agent pins a matching pair | open |
| A-003 | Svix refuses a second message with the same `eventId` in one application | A repeat creates a second webhook. A P1 probe against v1.105.0 returned 409 | open |
