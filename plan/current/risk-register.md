---
title: "Risk Register - Partner portal for endpoint registration"
summary: "Risks specific to the partner portal slice."
status: "active"
version: "0.5.0"
---
# Risk Register - Partner portal for endpoint registration

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Version:** 0.5.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | A partner token or auth secret reaches a log line or a response body | low | high | Fastify redacts `authorization`. Views come from metadata only. REQ-403 AC-3 and REQ-406 AC-2 check it | open |
| R-002 | security | A partner reaches another partner's endpoint | low | high | Every Svix call uses the application id from the checked token. REQ-403 AC-2 checks it | open |
| R-003 | security | Token checks leak timing | low | medium | Compare SHA-256 digests with `timingSafeEqual` | open |
| R-004 | operational | CI cannot reach the test receiver from Svix | medium | medium | Svix runs on the host network with a loopback allowlist (ADR-0019) | open |
| R-005 | technical | A header write fails after the endpoint create, leaving an endpoint with no auth | low | medium | The portal deletes the endpoint and returns 502 | open |
| R-006 | security | A loopback allowlist reaches production and allows request forgery | low | high | Only tests and the Mac guide set it. The guide marks it as test-only | open |
| R-007 | security | The page runs injected script from an endpoint URL or description | low | medium | The page sets text with `textContent`. The policy blocks inline script | open |
| R-009 | security | Svix returns a custom key header value to any Svix token holder | medium | medium | The Svix token stays an operator secret. The portal never reads headers back. Partners who need masking can use the `X-API-Key` default | open |
| R-008 | technical | Partner listing grows with every Svix application | low | low | Accepted for a proof | open |

## Assumptions Logged as Risks

| ID | Assumption | Impact if Wrong | Status |
|----|-----------|----------------|--------|
| A-001 | Svix masks custom key headers on read, as it masks `X-Api-Key` | Only the Svix API would show them. The portal never reads them back | wrong. A P2 probe showed `X-Partner-Key` unmasked. R-009 tracks it |
| A-002 | Svix sends stored headers with each delivery | REQ-406 AC-1 fails, and the auth options need another carrier. A P0 probe showed a Basic header arrive | open |
