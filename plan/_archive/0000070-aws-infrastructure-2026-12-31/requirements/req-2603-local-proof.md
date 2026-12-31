---
title: "Requirement: REQ-2603 - Run what the templates say"
summary: "The containers that the templates describe carry an event on local stand-ins."
status: "active"
version: "0.25.0"
---
# Requirement: REQ-2603 - Run what the templates say

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Source:** US-003
**Priority:** must-have

## User Story

As an operator, I see the containers that the templates describe carry an event, so that a wrong setting shows before the deploy.

## Functional Requirements

- The proof reads each task definition and each listener rule from the templates.
- Stand-ins take the names of Amazon EventBridge, Amazon SQS, AWS X-Ray, and the load balancer.
- The proof lists each setting that it changes.

## Acceptance Criteria

- [ ] AC-1: Whole flow
  - Given the tasks of `system.yaml` and `partner.yaml` in Docker
  - When an operator registers a partner, and `core-api` changes a product
  - Then the partner site shows the event through the balancer rules, and X-Ray gets the trace
- [ ] AC-2: Restarts
  - Given an event that waits for a retry, and an event in the outbox
  - When the hub task and the API task each start again
  - Then both events arrive
