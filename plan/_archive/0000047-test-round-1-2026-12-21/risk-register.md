---
title: "Risk Register - Test-and-fix round 1"
summary: "Risks specific to the round 1 fixes in core-api and the four partner services."
status: "active"
version: "0.10.0"
---
# Risk Register - Test-and-fix round 1

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000047-test-round-1
**Version:** 0.10.0
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | Lowercasing ids hides a client bug that sends mixed case | low | low | The contract allows any case for `format: uuid`. ADR-0030 accepts the risk and replies carry the stored lowercase id | accepted |
| R-002 | technical | The id hook misses an id field, so one route still compares by case | medium | low | REQ-1101 AC-1 covers a path id and two body ids. U1 lists each id field in the contract and tests one per resource | open |
| R-003 | operational | The portal now refuses a URL that a partner used before | low | low | Stores live in memory, so no stored endpoint survives a restart. The refused forms hold whitespace, control characters, a backslash, or an `@` | open |
| R-004 | operational | The receiver refuses a real Svix delivery whose id breaks the pattern | low | medium | Svix ids use `msg_` and a KSUID. The `req-506` system flow and the Mac receiver check send real deliveries and fail on a 400 | open |
| R-005 | technical | The size split changes event order across batches | low | low | The drainer closes a batch before the entry that would pass a limit, and a retry goes back to the head. REQ-1102 AC-2 checks write order | open |
| R-006 | technical | The BFF cursor rule drifts from the receiver rule | low | low | A receiver 400 on a list call maps to BFF 400, so drift gives 400 and never 502. ADR-0031 names both files | open |
| R-007 | technical | An existing test expects the old status or the old value | high | low | The execution plan's Test impact table lists each match and the unit that updates it | open |
| R-008 | security | A 4xx mapping in the site hides a real fault from the logs | low | medium | Only framework errors with a status from 400 to 499 map to 404. Any other fault still logs at error level and gets 500 (REQ-1105 AC-3) | open |
| R-009 | security | A new 400 detail echoes a raw `svix-id`, cursor, or URL into a reply or log | low | medium | Each detail names the field only. REQ-1103 and REQ-1104 set "raw value not logged" in their Input Validation sections | open |
| R-010 | technical | The `core-api` system spec clashes on port 3000 or 4010 with another run | low | low | Playwright runs `core-api` specs with one worker. Only U1 starts a system server in its batch | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | AWS counts a `PutEvents` entry as the UTF-8 bytes of `Source`, `DetailType`, `Detail`, and `Resources`, plus 14 | medium | A batch near the limit fails, and the retry splits it again. The Mac bus check shows it | open |
| A-002 | Real Svix message ids match `^[A-Za-z0-9_-]{1,128}$` | medium | The receiver refuses real deliveries, and the Mac receiver check shows it | open |
| A-003 | Fastify reports a body over its limit as status 413 and an unknown content type as status 415 on the error | medium | The error handler misses one case, and REQ-1101 AC-3 fails, which U1 fixes by error code | open |
