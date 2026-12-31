---
title: "Requirement: REQ-2503 - Trusted proxy address"
summary: "Behind a listed proxy, each caller has its own limit."
status: "active"
version: "0.24.0"
---
# Requirement: REQ-2503 - Trusted proxy address

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000066-hosted-on-aws
**Source:** US-003
**Priority:** must-have

## User Story

As a partner, I have my own rate limit behind a load balancer, so that another caller can't lock me out.

## Functional Requirements

- `TRUSTED_PROXY_ADDRESSES` takes addresses and CIDR ranges, split by commas.
- From a listed address, the caller is the last entry of `X-Forwarded-For` that no listed range covers.
- The setting works in `core-api`, `partner-portal`, `partner-receiver`, and `partner-bff`.

## Acceptance Criteria

- [ ] AC-1: Own limit
  - Given two callers behind a listed proxy
  - When one of them passes its limit
  - Then it gets 429, and the other one does not
- [ ] AC-2: No forgery
  - Given a caller that sends its own `X-Forwarded-For`
  - When it calls through the listed proxy, calls directly, or calls a service with no setting
  - Then the service counts its real address
- [ ] AC-3: Bad value
  - Given a value that is no address, or a range wider than /8
  - When the service starts
  - Then it names the setting without its value and exits with 1
