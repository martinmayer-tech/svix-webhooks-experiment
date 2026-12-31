---
title: "Requirement: REQ-2202 - Partner keys"
summary: "A partner key reaches the customers and orders of its partner only."
status: "active"
version: "0.21.0"
---
# Requirement: REQ-2202 - Partner keys

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I call the API with my own key, so that only I see my customers and orders.

## Functional Requirements

- Each key in `CORE_API_PARTNER_KEYS` belongs to one partner.
- A partner key reads the shared catalogue and cannot change it.
- A record of another partner looks the same as one that does not exist.

## Acceptance Criteria

- [x] AC-1: Own records
  - Given two partners with a customer and an order each
  - When each one lists, reads, and creates with its key
  - Then it sees its own records only, with its own totals, and a create takes its partner id
- [x] AC-2: Foreign records
  - Given the ids of another partner
  - When a partner reads, changes, or deletes them, or orders for that customer
  - Then each reply equals the reply for an unknown id
- [x] AC-3: Catalogue
  - Given a partner key
  - When it reads, creates, changes, or deletes a product or a category
  - Then each read gives 200 and each write gives 403
