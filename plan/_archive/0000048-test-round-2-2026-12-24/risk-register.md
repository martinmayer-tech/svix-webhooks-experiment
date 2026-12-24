---
title: "Risk Register - Test-and-fix round 2"
summary: "Risks specific to the round 2 fixes in core-api, the dispatcher, the portal, the receiver, and the BFF."
status: "active"
version: "0.11.0"
---
# Risk Register - Test-and-fix round 2

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000048-test-round-2
**Version:** 0.11.0
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | A DNS name that resolves to a private address still passes the portal check | medium | medium | The Svix default subnet blocklist refuses private addresses at send time. ADR-0033 records the gap, and the story map lists it as out of scope | accepted |
| R-002 | operational | A suite or run registers a loopback endpoint with `PORTAL_ALLOW_HTTP` off and now gets 400 | low | medium | Every playwright config and the end-to-end support file set the switch on. The Test impact table lists each loopback URL in a portal test | open |
| R-003 | operational | A deploy turns `PORTAL_ALLOW_HTTP` on and so loses the private host check | low | medium | The portal docs and the risk file state that the switch opens both http and private hosts. | open |
| R-004 | technical | A client that sends `limit=1e1` or `offset=0x10` today now gets 400 | low | low | The contract sets whole numbers. ADR-0034 accepts the change, and the 400 names the field | accepted |
| R-005 | operational | An event near 256 KB drops with no delivery where it once sent | low | medium | AWS refuses such an entry anyway. The single error line names the event id, type, and size | open |
| R-006 | technical | The new check counts the entry in a different way from `takeBatch`, so an entry at the limit drops | low | low | Both use `entrySize`. REQ-1202 AC-3 sends an entry of exactly 262,144 bytes | open |
| R-007 | security | A router error reply or log line echoes the raw path | low | medium | Each handler sends a fixed message and logs the error code only. REQ-1204 AC-1 and AC-2 assert that no body holds the path | open |
| R-008 | technical | A Fastify update renames a router error code, so a bad URL falls to the 500 branch | low | low | The handlers map by status, 400 or 414, and the tests pin each reply. The lock file pins Fastify 5 | open |
| R-009 | security | A framework error on a read token route now answers before the auth check | medium | low | The reply holds a fixed message and no record data. Fastify answered before auth already, so no new path opens | accepted |
| R-010 | technical | An existing test expects the old status, the old body, or a UTF-16 count | high | low | The execution plan's Test impact table lists each match and the unit that updates it | open |
| R-011 | technical | The two contracts gain a status against the brief, so a parity check or client drifts | low | low | ADR-0032 records the departure. No test compares the receiver or BFF status lists, and both contracts move to 0.11.0 | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | Every local run that registers a loopback endpoint turns on `PORTAL_ALLOW_HTTP` | medium | That run gets 400 on endpoint create, and its suite fails at once | open |
| A-002 | No event today passes 256 KB | medium | Such an event drops at once with a log line, where today it drops after 5 tries | open |
| A-003 | Fastify sends a bad URL and an over-long path part to `frameworkErrors` with status 400 and 414 | medium | A handler misses a case and REQ-1204 fails, which the unit fixes by error code | open |
| A-004 | A `preValidation` hook sees the raw query text before Ajv coerces it | medium | REQ-1201 AC-1 fails, and U1 moves the check to an `onRequest` hook | open |
