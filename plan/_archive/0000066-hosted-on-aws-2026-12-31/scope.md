---
title: "Scope - Production images"
summary: "In, out, and deferred boundaries for the production images."
status: "active"
version: "0.24.0"
---
# Scope - Production images

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000066-hosted-on-aws
**Version:** 0.24.0

## In Scope

- One bundle and one image for each of the six services (ADR-0059).
- A health check command in each image (ADR-0059).
- The `TRUSTED_PROXY_ADDRESSES` setting in the four services that count callers (ADR-0060).

## Out of Scope

- An image for Svix, PostgreSQL, or the collector.
- A push to a registry.

## Deferred

- The AWS templates. Blocked until row 26.
