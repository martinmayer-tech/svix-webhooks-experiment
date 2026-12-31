---
title: "Scope - AWS infrastructure as code"
summary: "In, out, and deferred boundaries for the AWS templates."
status: "active"
version: "0.25.0"
---
# Scope - AWS infrastructure as code

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Version:** 0.25.0

## In Scope

- Templates for the image registry, the system, and one partner (ADR-0061).
- A certificate that each task makes at its start, and a guard folder for the outbox (ADR-0062).
- A Valkey queue for Svix (ADR-0063).
- A local run of the containers that the templates describe.
- A guide from an empty account to a delivered webhook and back.

## Out of Scope

- A deploy to AWS. The human owns the account.
- More than one container of `core-api` or the portal.
- A test of the templates on a copy of the AWS services.

## Deferred

- Alarms, dashboards, and a redrive step. Blocked until row 27.
