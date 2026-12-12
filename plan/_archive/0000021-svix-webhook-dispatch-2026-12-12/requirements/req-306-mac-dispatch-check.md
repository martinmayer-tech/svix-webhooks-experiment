---
title: "Requirement: REQ-306 - Mac dispatch check"
summary: "The Mac run guide checks the dispatcher against a real SQS queue, EventBridge rule, and Svix server."
status: "active"
version: "0.4.0"
---
# Requirement: REQ-306 - Mac dispatch check

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Source:** US-004
**Priority:** must-have

## User Story

As a developer, I run the dispatcher with a local Svix server and no AWS access, so that CI proves the flow.

## Functional Requirements

- `src/webhook-dispatcher/deploy/compose.yaml` runs PostgreSQL 16 and Svix server v1.105.0 on the Mac.
- `docs/mac-run-guide.md` gains a dispatch section with AWS CLI steps:
  - Create an SQS queue and a dead-letter queue with `maxReceiveCount` 5.
  - Create a rule on the bus that matches `source` `core-api` and targets the queue, with a queue policy for EventBridge.
  - Start Svix, `core-api`, and the dispatcher, make one write, and list the Svix message.
  - Delete the rule and both queues.
- The guide names each check and its expected output.

## Acceptance Criteria

- [ ] AC-1: Compose file
  - Given `src/webhook-dispatcher/deploy/compose.yaml`
  - When a reader opens it
  - Then it pins `postgres:16` and `svix/svix-server:v1.105.0` and reads the JWT secret from the environment
- [ ] AC-2: Guide section
  - Given `docs/mac-run-guide.md`
  - When a reader follows the dispatch section
  - Then it lists create, run, check, and delete steps, each with its expected output

## Dependencies

- REQ-305 for the run commands. The EventBridge section from 0000020.
