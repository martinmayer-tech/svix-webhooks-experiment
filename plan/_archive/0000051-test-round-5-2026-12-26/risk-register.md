---
title: "Risk Register - Test-and-fix round 5"
summary: "Risks specific to the round 5 fixes in the six services and api-events."
status: "active"
version: "0.14.0"
---
# Risk Register - Test-and-fix round 5

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Version:** 0.14.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | A receive limit at or below the long poll fails every quiet poll | low | high | The limit is the poll time plus 5 s. REQ-1502 AC-1 checks the 25 s value and a quiet poll | open |
| R-002 | technical | The undo deletes an endpoint that another request made | low | high | It deletes by a random `uid` that one request sent once. REQ-1506 AC-1 holds an older endpoint with the same URL | open |
| R-003 | operational | Svix applies a create after the last undo try, about 15 s after the portal gave up | low | medium | One `webhook service create unconfirmed` warning names the partner. ADR-0042 states the case. A partner can delete the endpoint in the portal | accepted |
| R-004 | technical | The stop rule closes a socket before its reply leaves the process | low | medium | It waits 250 ms after the last reply ends. REQ-1502 AC-3 reads a full reply across the stop | open |
| R-005 | operational | A dispatcher with a batch in hand and a hung SQS waits 5 s for each delete, up to 50 s | low | medium | Each message stays in SQS and Svix refuses a repeat, so a `SIGKILL` loses no event (ADR-0014) | accepted |
| R-006 | operational | An aborted receive uses one of the 5 receives SQS allows before the dead-letter queue | low | low | Only a stop or a hung call aborts one. The Mac guide shows how to read that queue | accepted |
| R-007 | operational | A running set-up holds a token or `HOST` that the new checks refuse | low | medium | The start error names the variable. Each token the Mac guide makes passes the check | open |
| R-008 | security | A start error, an undo line, or a raw error reply holds a secret or request bytes | low | high | Each text is fixed. REQ-1503, REQ-1504, and REQ-1506 each assert it with a marker value | open |
| R-009 | technical | The early 404 in the BFF skips CORS, `nosniff`, or the span end | low | medium | Fastify still runs `onSend` and `onResponse` for a hook reply. The REQ-1204 and REQ-803 tests still run | open |
| R-010 | operational | A long Svix outage makes each failed portal create add 4 delete calls | medium | low | Each call takes at most 5 s, and the tries end after 15 s | accepted |
| R-011 | technical | U2 edits `api-events` while the other units import it, so a run meets a half-written file | low | low | U2 changes the source in one save. A unit that meets an `api-events` import error runs again | open |
| R-012 | technical | An existing test breaks on the page timer, the raw error replies, or the `HOST` checks | high | low | The Test impact table lists each match and the unit that updates it | open |
| R-013 | operational | `HOST=localhost` binds two addresses, and a stop cuts a reply on the second one | low | low | Each service binds `127.0.0.1` by default. ADR-0041 states the case | accepted |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | Svix v1.105.0 accepts a `uid` in place of an id on each delete. The agent tested both deletes | medium | The undo logs a failure for each lost reply | open |
| A-002 | An abort signal ends the SDK call, its retries, and its body read. The agent tested each | medium | The race still ends the wait, and one socket stays open until SQS closes it | open |
| A-003 | A Playwright spec does not count on a socket that stays open across a service stop | medium | The spec fails at P3, and the owning unit fixes it | open |
