---
title: "Risk Register - End-to-end proof and Mac run guide"
summary: "Risks specific to the end-to-end proof slice."
status: "active"
version: "0.9.0"
---
# Risk Register - End-to-end proof and Mac run guide

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000025-end-to-end-proof
**Version:** 0.9.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | Twelve child processes make the suite slow or flaky in CI | medium | medium | Each process gets a health wait with a 30 s limit. Each check polls with a time limit, never a fixed sleep. REQ-903 AC-3 holds the 3-minute run time | open |
| R-002 | technical | A stale Svix application from an earlier run adds deliveries to a receiver | low | low | Each run makes a fresh partner and deletes its Svix application in `afterAll`. Each receiver keeps its events in memory, so a restart starts empty | open |
| R-003 | technical | A port clashes with another workspace's system tests | low | medium | The suite takes 3800 to 3830 and 4040, which no other workspace uses. The component manifest lists them | open |
| R-004 | security | A secret leaks into a page, a BFF reply, or a service log | low | high | REQ-903 AC-2 scans every page text, reply body, and process log for each run secret. A failure names the source, not the value | open |
| R-005 | security | A child process inherits a session `AWS_` value | low | high | The support filters the child environment by key name only and sets the dummy pair `test`/`test`. CLAUDE.md hard limit 6 and ADR-0028 apply | open |
| R-006 | technical | The portal page shows a signing secret by design, so the scan fails on a correct page | medium | low | The scan reads page text, not input values. If the page shows a secret by design, U1 drops that value from the page scan only and records the change | open |
| R-007 | technical | The flow time p95 fails on a slow CI host rather than a real fault | medium | medium | The spec polls every 50 ms and logs each BFF's p95 and largest sample. A failure points at one hop | open |
| R-008 | operational | A change to the dispatcher fake AWS breaks this suite | low | medium | The suite imports the fake and never copies it. The dispatcher's own specs and this suite run in the same CI step | open |
| R-009 | technical | A fault check passes because the sentinel arrives before a late stray event | low | medium | Each fault check waits 5 s after the sentinel reaches the other BFFs before it judges the absent event | open |
| R-010 | compliance | Fake customer data looks like personal data in a CI log | low | low | Names and emails use a fixed fake domain and a random suffix. No real name or address appears | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | Svix delivers to each endpoint apart, so a stopped receiver does not delay the others | medium | REQ-902 AC-3 fails, and the finding goes to the backlog | open |
| A-002 | The local Svix server delivers within 2 s at p95, as `req-506` measured | medium | REQ-903 AC-1 fails | open |
| A-003 | The portal page takes loopback `http` endpoint URLs when `PORTAL_ALLOW_HTTP` is on | medium | The spec registers through the portal API and keeps the page for sign-in and delete only. U1 records the change | open |
| A-004 | Two stacks of 12 child processes fit in the 3-minute run time | medium | The two specs share one stack through a Playwright global set-up, and ADR-0029 gains a revision | open |
