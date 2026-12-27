---
title: "Requirement: REQ-1601 - Limiter"
summary: "One small module counts callers in a fixed window, bounds its memory, and reads its limits from checked settings."
status: "active"
version: "0.15.0"
---
# Requirement: REQ-1601 - Limiter

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000057-rate-limits
**Source:** US-004
**Priority:** must-have

## User Story

As an operator, I set both limits per service, so that I can match them to real traffic.

## Functional Requirements

- `src/rate-limit.ts` is the same file in `core-api`, `partner-portal`, `partner-bff`, and `partner-receiver` (ADR-0045).
- A window lasts 60 s and starts at the first request of a caller.
- `take(caller)` counts one request. It gives 0 up to the limit, and the seconds to wait past it.
- `blocked(caller)` gives the seconds to wait once the count reaches the limit. It counts nothing.
- The store holds at most 10,000 callers. At that size it drops ended windows first, then the oldest one.
- `callerAddress(ip)` gives an IPv4 address as it is, an IPv4-mapped address as IPv4, and an IPv6 address as its /64 network.
- `RATE_LIMIT_PER_MINUTE` defaults to 600. `AUTH_FAILURES_PER_MINUTE` defaults to 20. Each takes a whole number from 1 to 1,000,000.

## Acceptance Criteria

- [ ] AC-1: Counts and waits
  - Given a limit of 3 and a test clock
  - When a caller takes 4 times, then the window ends
  - Then the fourth take gives the seconds left, rounded up
  - And the caller starts a fresh window after 60 s
- [ ] AC-2: Bounded memory
  - Given a store at 10,000 callers
  - When 10,000 more callers arrive
  - Then the store holds 10,000 callers
- [ ] AC-3: Settings
  - Given a limit setting of `0`, `1.5`, `abc`, or `1000001`
  - When the service loads its settings
  - Then it throws a message that names the variable and not the value
