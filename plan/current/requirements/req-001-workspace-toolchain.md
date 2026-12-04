---
title: "Requirement: REQ-001 - Workspace toolchain"
summary: "An npm workspace over src/* with lint, type check, and Vitest scripts at the root."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-001 - Workspace toolchain

**Skill:** [plan](../skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Source:** US-001
**Priority:** must-have

## User Story

As a developer, I run lint, type check, and unit tests from the repo root, so that every component shares one toolchain.

## Functional Requirements
- The root `package.json` declares npm workspaces over `src/*` and `engines.node` `>=22`.
- The root scripts `lint`, `typecheck`, and `test` run ESLint, `tsc --noEmit`, and `vitest run` over every workspace.
- A shared `tsconfig.base.json` sets strict mode, `module` `NodeNext`, and target `ES2023`.
- ESLint uses a flat config with the `typescript-eslint` recommended rules.

## Acceptance Criteria
- [ ] AC-1: Lint passes
  - Given a clean checkout after `npm ci`
  - When the developer runs `npm run lint`
  - Then the command exits 0
- [ ] AC-2: Type check passes
  - Given a clean checkout after `npm ci`
  - When the developer runs `npm run typecheck`
  - Then the command exits 0
- [ ] AC-3: Unit tests pass
  - Given a clean checkout after `npm ci`
  - When the developer runs `npm test`
  - Then Vitest runs the tests of every workspace and exits 0

## Dependencies
- None.
