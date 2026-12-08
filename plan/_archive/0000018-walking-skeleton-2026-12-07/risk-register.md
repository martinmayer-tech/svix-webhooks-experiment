---
title: "Risk Register - Walking skeleton with products CRUD"
summary: "Risks specific to the walking skeleton."
status: "active"
version: "0.1.0"
---
# Risk Register - Walking skeleton with products CRUD

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Version:** 0.1.0
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | The routes drift from `openapi.yaml` | low | high | The contract test compares method and path pairs, and system tests validate each response body | open |
| R-002 | technical | Fastify's Ajv rejects an OpenAPI 3.1 keyword in a loaded schema | low | medium | The loader strips OpenAPI-only keywords, and a unit test loads every schema | open |
| R-003 | security | A weak key comparison leaks key length or content through timing | low | medium | Compare SHA-256 digests with `crypto.timingSafeEqual` | open |
| R-004 | operational | The CI runner lacks a step the cloud session has, such as a browser | medium | low | System API tests use the Playwright `request` fixture and need no browser | open |
| R-005 | security | A real key lands in the repo | low | high | No default key in code. Tests make a random key per run | open |

## Assumptions Logged as Risks

| ID | Assumption | Impact if Wrong | Status |
|----|-----------|----------------|--------|
| A-001 | `@playwright/test` 1.63.0 matches the installed browser build | Browser tests in later rows need `executablePath` | open |
| A-002 | Partners accept offset pagination for this proof | A later row moves to cursor pagination | open |
