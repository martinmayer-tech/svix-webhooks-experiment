---
title: "Requirement: REQ-2602 - Templates for the whole system"
summary: "Three templates describe the registry, the system, and one partner."
status: "active"
version: "0.25.0"
---
# Requirement: REQ-2602 - Templates for the whole system

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I create the whole system from templates, so that no step in a console can go wrong.

## Functional Requirements

- `registry.yaml`, `system.yaml`, and `partner.yaml` sit in `src/aws-hosting/templates/`.
- Every service, Svix, and the collector run on Amazon ECS with AWS Fargate.
- A role may use a wildcard resource for the X-Ray and token calls only, because AWS takes nothing else there.
- A deploy never runs two tasks of `core-api` or the portal at once.

## Acceptance Criteria

- [ ] AC-1: Valid
  - Given the three templates
  - When `npm run lint:templates` runs with no AWS account
  - Then `cfn-lint` reports zero errors and zero warnings
- [ ] AC-2: Closed
  - Given the three templates
  - When a test reads each security group, role, and container setting
  - Then only the balancer takes calls from the internet, each role names its resources, and no setting holds a secret value
- [ ] AC-3: Settings match
  - Given the settings that each service reads
  - When a test compares them with the container settings in the templates
  - Then each setting has a reader, and each required setting has a value
