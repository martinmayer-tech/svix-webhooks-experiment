---
title: "Requirement: REQ-2201 - Owned records"
summary: "Each customer names its partner, and each order takes the partner of its customer."
status: "active"
version: "0.21.0"
---
# Requirement: REQ-2201 - Owned records

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I name the partner that each customer belongs to, so that its orders belong to that partner too.

## Functional Requirements

- A customer holds `partnerId`, the id that the portal gave the partner. An order copies it from its customer.
- An operator must send `partnerId` with a customer create. No update changes it.
- An email is unique within one partner.

## Acceptance Criteria

- [ ] AC-1: Create
  - Given an operator key
  - When it creates a customer with `partnerId`, and an order for that customer
  - Then both replies hold that `partnerId`
- [ ] AC-2: No owner
  - Given an operator key
  - When it creates a customer with no `partnerId`, or sends `partnerId` in an update
  - Then the reply is 400 that names `partnerId`
- [ ] AC-3: Email
  - Given two partners
  - When each one gets a customer with the same email
  - Then both creates give 201, and a repeat within one partner gives 409
