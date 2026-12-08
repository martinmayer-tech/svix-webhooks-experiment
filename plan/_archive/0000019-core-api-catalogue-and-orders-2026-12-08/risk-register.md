---
title: "Risk Register - Categories, customers, and orders"
summary: "Risks specific to the catalogue and orders slice."
status: "active"
version: "0.2.0"
---
# Risk Register - Categories, customers, and orders

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Version:** 0.2.0
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | The routes drift from `openapi.yaml` as it grows to 19 operations | low | high | The contract test compares method and path pairs, and system tests validate each body | open |
| R-002 | technical | An order total passes `Number.MAX_SAFE_INTEGER` | low | medium | Caps on line count and quantity, and a total check that returns 422 | open |
| R-003 | technical | The nullable `categoryId` in `ProductUpdate` trips the contract loader or Ajv | medium | low | A unit test loads every schema, and a system test unlinks a category | open |
| R-004 | security | Customer emails reach the logs | low | medium | The logger never records bodies. A unit test checks the log line of a customer create | open |
| R-005 | technical | A check and its write interleave across requests | low | low | Handlers run with no `await` between the check and the write | open |

## Assumptions Logged as Risks

| ID | Assumption | Impact if Wrong | Status |
|----|-----------|----------------|--------|
| A-001 | One store module per resource keeps the code readable | A shared generic store replaces them in P2 | open |
