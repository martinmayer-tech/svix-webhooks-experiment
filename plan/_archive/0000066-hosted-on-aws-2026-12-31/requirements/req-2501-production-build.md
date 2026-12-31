---
title: "Requirement: REQ-2501 - Production build"
summary: "Each service builds to one file that plain Node runs."
status: "active"
version: "0.24.0"
---
# Requirement: REQ-2501 - Production build

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000066-hosted-on-aws
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I build each service to one file, so that it runs with plain Node and no development tool.

## Functional Requirements

- `npm run build` writes one folder for each of the six services.
- A folder holds the bundle, its source map, the contract, the page, and the event schemas.
- The source map names files and holds no source text.

## Acceptance Criteria

- [ ] AC-1: Runs
  - Given the built folder of a service, copied away from the repo
  - When plain Node starts it with its settings
  - Then `/health` answers 200, and the contract and page equal the source files
- [ ] AC-2: Only what it needs
  - Given a build
  - When an operator lists a folder
  - Then it holds the listed files only
