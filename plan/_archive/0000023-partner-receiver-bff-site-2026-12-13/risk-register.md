---
title: "Risk Register - Partner receiver and BFF"
summary: "Risks specific to the partner receiver and BFF slice."
status: "active"
version: "0.6.0"
---
# Risk Register - Partner receiver and BFF

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Version:** 0.6.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | A signing secret, auth value, or read token reaches a log line or a BFF reply | low | high | Fastify redacts the auth and signature headers and never logs a body. REQ-502 AC-3, REQ-505 AC-3, and REQ-506 AC-3 check it | open |
| R-002 | security | A forged delivery passes the checks and lands in the store | low | high | The fixed check order from ADR-0022. REQ-502 AC-1 and AC-2 cover each check | open |
| R-003 | security | Auth or read token checks leak timing | low | medium | Compare SHA-256 digests with `timingSafeEqual` | open |
| R-004 | technical | An unbounded store exhausts receiver memory | medium | medium | `RECEIVER_MAX_EVENTS` caps the store and drops the oldest event. REQ-503 AC-3 checks it | open |
| R-005 | security | The BFF has no user sign-in, so any local caller reads the events | medium | medium | The BFF binds to loopback and allows one CORS origin (ADR-0023) | open |
| R-006 | operational | Svix cannot reach the receivers in CI | low | medium | CI keeps the host network and the loopback allowlist from ADR-0019 | open |
| R-007 | technical | A body parser changes the bytes before `Webhook.verify` reads them, so every signature fails | medium | high | The webhook route keeps the raw body bytes. REQ-502 AC-1 signs and sends real bytes | open |
| R-008 | technical | A cap eviction drops a `svix-id`, so a late Svix retry of that message lands again | low | low | Accepted for a proof. The default cap of 1000 outlasts the retry window of a test run | open |
| R-009 | operational | A receiver restart empties the store | medium | low | Svix keeps each message and can resend it. The north star allows no database | open |
| R-010 | technical | The BFF summary reads `stats` from one list call, so a wrong `stats` count goes unseen | low | low | REQ-504 AC-3 and REQ-505 AC-1 check the counts against stored events | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | `Webhook.verify` in SDK 2.11.2 needs the raw body bytes | medium | The signature check fails on a parsed body. R-007 tracks the mitigation | open |
| A-002 | Svix retries a delivery after a non-2xx reply | medium | A Svix retry can't drive the repeat test. REQ-506 AC-1 sends a direct signed repeat instead | open |
| A-003 | The host-network Svix step in `ci.yml` serves the new system tests with no new step | medium | U4 adds a step to `ci.yml` and records the change | open |
