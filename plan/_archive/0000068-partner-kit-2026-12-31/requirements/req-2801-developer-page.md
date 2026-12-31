---
title: "Requirement: REQ-2801 - Developer page"
summary: "One public page holds the quick start, the delivery rules, and every event."
status: "active"
version: "0.27.0"
---
# Requirement: REQ-2801 - Developer page

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000068-partner-kit
**Source:** US-001, US-003
**Priority:** must-have

## User Story

As a partner developer, I see each event with its fields and an example, so that I can plan my code.

## Functional Requirements

- The portal serves the page, its style, the schemas, and the samples with no token.
- The page lists each event type with its meaning, who gets it, its fields, its example, and its schema.
- The page states the headers, the signature rule, the answer time, the retry times, and the rule for repeats.
- The portal page links to it.

## Acceptance Criteria

- [ ] AC-1: Catalogue
  - Given the running portal
  - When a developer opens the page
  - Then it shows each event type with each field of its schema and a valid example
- [ ] AC-2: Files
  - Given the page
  - When a browser follows each link
  - Then each one leads to a file or a heading that exists, and no other file name gets an answer
- [ ] AC-3: Safe page
  - Given the page
  - When the portal answers
  - Then the reply carries the content security policy, and the page holds no script
