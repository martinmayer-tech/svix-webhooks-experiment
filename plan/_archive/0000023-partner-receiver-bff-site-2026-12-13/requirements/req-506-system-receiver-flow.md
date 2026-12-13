---
title: "Requirement: REQ-506 - System receiver flow"
summary: "Playwright tests drive Svix deliveries through portal-registered endpoints into four receivers and the BFF, and measure the latency targets."
status: "active"
version: "0.6.0"
---
# Requirement: REQ-506 - System receiver flow

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Source:** US-006
**Priority:** must-have

## User Story

As a partner, I get a Svix message through my registered endpoint into my receiver and BFF, so that the whole path is proven.

## Functional Requirements

- The tests live in `src/partner-receiver/tests/system/` and run against a real Svix server on `127.0.0.1:8071`.
- The tests start `partner-portal` on port 3200 with `PORTAL_ALLOW_HTTP` true, and sign a Svix token from `SVIX_JWT_SECRET`.
- They create one partner and register four endpoints through the portal, one per auth option, on `http://127.0.0.1:3300/webhooks` to `http://127.0.0.1:3303/webhooks`.
- They read each signing secret from the portal, then start each receiver with it and the matching auth settings.
- They start the BFF on port 3400 against the `bearer` receiver.
- They register the 11 event types in Svix before they run, as the dispatcher does.
- They send schema-valid events that match the `api-events` schemas.
- CI runs Svix on the host network with the loopback allowlist from ADR-0019.

## Acceptance Criteria

- [ ] AC-1: Each receiver keeps each message once
  - Given a partner with one endpoint per auth option, each on its own receiver
  - When the test sends three Svix messages, then sends one signed repeat of each `svix-id` straight to each receiver
  - Then each receiver stores three events, one per message, and the BFF lists the three from the `bearer` receiver
- [ ] AC-2: Latency targets
  - Given a running receiver and BFF
  - When the test sends 200 signed deliveries straight to the receiver, 20 Svix messages, and fills the store to 1000 events
  - Then receipt p95 is under 50 ms, and delivery delay p95 from send to stored event is under 2 s
  - And BFF list p95 over 100 calls is under 100 ms
- [ ] AC-3: No secret leaves the services
  - Given the captured receiver and BFF logs and every BFF reply of the run
  - When the test scans them for the signing secrets, auth values, read token, and event body values
  - Then no log line or BFF reply holds any of them

## Dependencies

- REQ-501 to REQ-505. The Svix server from ADR-0015. `partner-portal` for endpoint registration.
