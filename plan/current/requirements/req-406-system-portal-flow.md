---
title: "Requirement: REQ-406 - System portal flow"
summary: "Playwright tests drive the portal against a real Svix server and a local receiver."
status: "active"
version: "0.5.0"
---
# Requirement: REQ-406 - System portal flow

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Source:** US-003, US-005
**Priority:** must-have

## User Story

As a partner, I register an endpoint with None, Bearer, API key, or Basic auth, so that my receiver can check each call.

## Functional Requirements

- Playwright starts the portal on port 3200 with `PORTAL_ALLOW_HTTP` true. It signs its own Svix token from `SVIX_JWT_SECRET`.
- A test receiver on `127.0.0.1` records each delivery with its headers.
- The tests register the 11 event types in Svix before they run, as the dispatcher does.
- CI runs Svix on the host network with `SVIX_WHITELIST_SUBNETS` set to `["127.0.0.1/32"]`, and installs Chromium for the browser test.

## Acceptance Criteria

- [ ] AC-1: Delivery carries each auth header
  - Given a partner with one endpoint for each auth option, all on the test receiver
  - When the test creates one Svix message in the partner application
  - Then the receiver gets four deliveries with the right `Authorization` or key header, and a `svix-signature`
- [ ] AC-2: Secrets stay hidden and partners stay apart
  - Given two partners with endpoints
  - When each reads the other's endpoint, and each lists its own
  - Then the cross reads get 404, and no response body holds a secret value
- [ ] AC-3: Registration latency
  - Given one partner
  - When the test registers 20 Bearer endpoints in turn
  - Then the p95 registration time is under 500 ms

## Dependencies

- REQ-402 to REQ-405. The Svix server from ADR-0015.
