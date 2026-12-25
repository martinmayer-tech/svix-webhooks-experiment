---
title: "Risk Register - Test-and-fix round 3"
summary: "Risks specific to the round 3 fixes in core-api, the portal, the receiver, and the BFF."
status: "active"
version: "0.12.0"
---
# Risk Register - Test-and-fix round 3

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000049-test-round-3
**Version:** 0.12.0
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | A consumer trusted the old order claim and applies an older update last | low | low | No consumer in this repo keeps state per record. ADR-0035 tells a consumer to sort by `occurredAt` | accepted |
| R-002 | technical | Two writes in the same millisecond now carry the same `occurredAt` | medium | low | The contract never promised unique times. Updates to one record stay strictly later, since `updatedAt` moves 1 ms past the last value | accepted |
| R-003 | operational | The close count counts an event twice when it sits in both the queue and the batch in flight | low | low | A retry joins the queue only after its call ends. REQ-1301 AC-1 checks a count of 12 for 12 events | open |
| R-004 | operational | A metadata undo also fails, so the view shows the new type while Svix sends the old header | low | medium | The portal logs `webhook service undo failed` with the operation. The partner can repeat the change | open |
| R-005 | operational | An application delete after a failed onboarding also fails, so a pending partner stays listed | low | low | The log line names the step. The pending partner holds no valid token, so it cannot act | open |
| R-006 | technical | Svix refuses a header name that the probe list did not hold, so the partner still gets 502 | medium | low | The probe tested about 100 names in common use. A later round can add more | accepted |
| R-007 | security | The secret check or its error echoes part of the signing secret | low | high | The message is fixed text. REQ-1303 AC-1 asserts that no message holds the refused body | open |
| R-008 | technical | The SDK decoder refuses a secret that Svix issues | low | medium | The check calls the same decoder the receiver uses at start. Svix issues standard base64 keys | open |
| R-009 | technical | The timestamp check refuses a real Svix delivery | low | medium | Svix sends whole seconds as digits. The end-to-end suite delivers through real Svix at P3 | open |
| R-010 | technical | An existing test expects the old close count, call order, or summary status | high | low | The execution plan's Test impact table lists each match and the unit that updates it | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | Svix v1.105.0 refuses only the probed names in common use | medium | Another name still gets 502, and a later round finds it | open |
| A-002 | A Svix call that undoes a failed step succeeds | medium | The portal logs the failed undo and returns 502 | open |
| A-003 | The Svix SDK `Webhook` constructor throws for every body its verify step cannot use | medium | A bad secret passes the check and fails at the first delivery, which U3 fixes with an explicit decode | open |
| A-004 | Every test secret in the suites is valid base64 | medium | A suite fails at start, and its unit updates the secret | open |
