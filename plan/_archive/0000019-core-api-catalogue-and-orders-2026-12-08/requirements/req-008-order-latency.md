---
title: "Requirement: REQ-008 - Order latency"
summary: "Order create stays fast enough for an interactive client."
status: "active"
version: "0.2.0"
---
# Requirement: REQ-008 - Order latency

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Source:** US-004
**Priority:** must-have

## User Story

As a partner developer, I place, read, and list orders and change their status, so that I can track each one.

## Functional Requirements

- A 3-line `POST /api/v1/orders` returns in under 100 ms at p95.
- A system test sends 200 sequential requests to a local service and computes the p95.

## Acceptance Criteria

- [ ] AC-1: Order create p95
  - Given a running service with 3 products and 1 customer
  - When the test places 200 orders of 3 lines in sequence
  - Then the p95 of the response times is under 100 ms

## Dependencies

- REQ-004.
