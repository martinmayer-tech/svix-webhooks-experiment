---
title: "Risk Register - Platform skeleton and local stack"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.1.0"
---
# Risk Register - Platform skeleton and local stack

**Skill:** [plan](../skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Version:** 0.1.0
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | operational | Docker Hub rate limits fail image pulls locally or in CI | medium | medium | The 120-second bound starts after the pull. CI pulls in a separate step with retries | open |
| R-002 | technical | Kafka in single-node KRaft starts slower than 120 seconds on a busy runner | low | medium | Health check polls every 5 seconds with a 30-second start period | open |
| R-003 | technical | A floating image tag changes Svix or Kafka behaviour between runs | low | medium | The stack pins every image tag | mitigated |
| R-004 | security | A developer commits a real Svix JWT secret | low | high | `.env` is in `.gitignore`, and `.env.example` holds an empty value | mitigated |
| R-005 | technical | The tracing bootstrap blocks shutdown when no collector listens | medium | low | `shutdown()` resolves after the exporter timeout, and a unit test covers it | open |

## Assumptions Logged as Risks

| ID | Assumption | Impact if Wrong | Status |
|----|-----------|----------------|--------|
| A-001 | `vitest` brings `@types/node`, so the workspace needs no unlisted package for Node types | Type check fails, and the step stops for a dependency approval | open |
| A-002 | GitHub-hosted `ubuntu-latest` runners ship Docker with Compose | The CI stack job fails | open |
