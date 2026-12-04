---
title: "Requirement: REQ-002 - Product manifest"
summary: "product.yml declares the product id and lists the components."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-002 - Product manifest

**Skill:** [plan](../skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Source:** US-002
**Priority:** must-have

## User Story

As a developer, I read the product id from `product.yml`, so that versions and archives name the product.

## Functional Requirements
- `product.yml` at the repo root holds `id: "svix-webhooks-experiment"`.
- `product.yml` lists each component with the path of its `component.yml`.

## Acceptance Criteria
- [ ] AC-1: Product id
  - Given the repo root
  - When a test reads `product.yml`
  - Then the `id` field equals `svix-webhooks-experiment`
- [ ] AC-2: Component list
  - Given the repo root
  - When a test reads the `components` list of `product.yml`
  - Then each listed path names an existing `component.yml` whose `id` matches the entry

## Dependencies
- REQ-001 for the test runner.
