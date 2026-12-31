---
title: "Requirement: REQ-2206 - Proof with two partners"
summary: "Two partners run side by side on the whole system with no shared customer or order."
status: "active"
version: "0.21.0"
---
# Requirement: REQ-2206 - Proof with two partners

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Source:** US-006
**Priority:** must-have

## User Story

As an operator, I see two partners run side by side on the whole system with no shared customer or order.

## Functional Requirements

- The proof runs the portal, `core-api`, the dispatcher, Svix, and a receiver for each partner.

## Acceptance Criteria

- [x] AC-1: Separate
  - Given two partners, each with an endpoint and an API key
  - When each one creates a customer and an order
  - Then each receiver holds its own four events and none of the other partner
- [x] AC-2: Shared
  - Given the same two partners
  - When an operator creates a product
  - Then both receivers hold that event
