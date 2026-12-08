---
title: "Requirement: REQ-006 - Mac bus check"
summary: "The Mac run guide lists the steps that check the event flow against a real EventBridge bus."
status: "active"
version: "0.3.0"
---
# Requirement: REQ-006 - Mac bus check

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Source:** US-003
**Priority:** must-have

## User Story

As the platform, I send each event to an EventBridge bus and retry a failure, so that a short outage loses no event.

## Functional Requirements

- `docs/mac-run-guide.md` gains a section for the EventBridge check. It lists AWS CLI steps in order:
  1. Create a bus named `svix-webhooks-experiment`.
  2. Create a rule on that bus with the pattern `{"source": ["core-api"]}`, and a CloudWatch Logs log group as its target.
  3. Start `core-api` with `EVENTS_PUBLISHER=eventbridge`, the bus name, and the region.
  4. Make one write of each kind, then read the log group.
  5. Delete the rule, the target, the log group, and the bus.
- The section names the IAM actions the Mac profile needs: `events:PutEvents` for the run, and the create and delete actions for the set-up.
- The section states the expected result: 12 events across the 11 types, each with `source` `core-api`. `customer.created` appears twice, because the customer with an order cannot be deleted.
- The guide names no account id, key, or secret.

## Acceptance Criteria

- [ ] AC-1: Steps listed
  - Given `docs/mac-run-guide.md`
  - When a reviewer reads the EventBridge section
  - Then it lists set-up, run, check, and clean-up commands in that order, with the expected result
- [ ] AC-2: No secrets
  - Given the guide
  - When the P3 security review scans it
  - Then it holds no AWS account id, access key, or secret

## Dependencies

- REQ-004 for the setting names.
