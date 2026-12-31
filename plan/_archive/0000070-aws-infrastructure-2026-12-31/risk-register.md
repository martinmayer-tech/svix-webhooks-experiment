---
title: "Risk Register - AWS infrastructure as code"
summary: "Risks specific to the AWS templates."
status: "active"
version: "0.25.0"
---
# Risk Register - AWS infrastructure as code

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Version:** 0.25.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | AWS refuses something that `cfn-lint` accepts | medium | medium | CloudFormation goes back on a fault, and the guide creates one stack at a time | open |
| R-002 | technical | The local run differs from AWS Fargate | medium | medium | The proof lists each setting that it changes, and the docs list each difference | open |
| R-003 | security | Tasks have public addresses, because no NAT gateway exists | low | high | Each task group takes calls from the balancer only, and a unit test checks it | open |
| R-004 | security | The balancer does not check the certificate of a container | low | medium | The traffic stays inside the network, and only the balancer reaches the containers | open |
| R-005 | operational | A lost Valkey node loses the waiting retries | low | medium | The partner replays from the portal (REQ-2302) | open |
| R-006 | operational | A forced stop of a host loses the last lines of the outbox on Amazon EFS | low | medium | ADR-0048 accepts the same risk for a power loss | open |
| R-007 | operational | Two tasks of `core-api` overlap during a deploy while the bus is away, and lose an event | low | medium | The deploy rule and a stop limit of 15 s make it unlikely. No one has checked it on AWS | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | The human has a public domain in Amazon Route 53 | medium | The certificate needs records that the operator adds | open |
