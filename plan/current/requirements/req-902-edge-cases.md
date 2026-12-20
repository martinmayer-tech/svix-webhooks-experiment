---
title: "Requirement: REQ-902 - Edge cases"
summary: "A deleted endpoint, a stopped receiver, and a rejected write each leave the other delivery paths unchanged."
status: "active"
version: "0.9.0"
---
# Requirement: REQ-902 - Edge cases

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000025-end-to-end-proof
**Source:** US-002
**Priority:** must-have

## User Story

As a product owner, I see each fault leave the other paths unchanged, so that one fault stays local.

## Functional Requirements

- The spec lives at `src/end-to-end/tests/system/req-902-edge-cases.spec.ts`. It starts its own stack through the REQ-901 support, on the same ports. The support's `EndToEndStack` starts it without the partner site, since no edge case reads the site. Playwright runs the two specs one after the other with one worker.
- The spec registers four endpoints in the portal page, as REQ-901 does, and makes one product create as a warm-up write.
- The faults run in this order: the rejected write, then the deleted endpoint, then the stopped receiver. Each fault leaves the stack in a state the next fault expects.
- A sentinel write is a valid product create made after a fault. The spec reads each BFF until the sentinel event arrives. Each check then judges the events listed before it.
- The rejected write is a `POST /api/v1/products` with a body that breaks the `core-api` contract. `core-api` answers 400.
- The partner deletes the API key endpoint through the portal page. The portal API then lists three endpoints.
- The spec stops the Basic receiver by its own pid. Its BFF stays up.
- The flow time limit is the REQ-903 target of 5 s from the `core-api` reply to the BFF read.
- A finding that needs a service change goes to `plan/backlog/`. The spec does not work around it.

## Acceptance Criteria

- [ ] AC-1: A rejected write emits no event
  - Given the four endpoints and the warm-up event at every BFF
  - When the client sends a product create that `core-api` rejects with 400, then a sentinel write
  - Then each BFF lists the sentinel event, and no BFF lists an event between the warm-up and the sentinel
- [ ] AC-2: A deleted endpoint gets no later event
  - Given the stack after AC-1
  - When the partner deletes the API key endpoint in the portal page and the client makes a sentinel write
  - Then the None, Bearer, and Basic BFFs list the sentinel event within 5 s of the `core-api` reply
  - But the API key BFF still lists no sentinel event 5 s after the other three have it
- [ ] AC-3: A stopped receiver does not delay the others
  - Given the stack after AC-2
  - When the spec stops the Basic receiver and the client makes a sentinel write
  - Then the None and Bearer BFFs list the sentinel event within 5 s of the `core-api` reply
  - And the Basic BFF answers its read with 502, as its contract names for an unreachable receiver

## Dependencies

- REQ-901 for the stack and the support.
- REQ-405 AC-2 for endpoint delete in the portal page. ADR-0014 for one Svix application per partner.
- Assumption A-001 in the risk register: Svix delivers to each endpoint apart, so a stopped receiver does not delay the others.
