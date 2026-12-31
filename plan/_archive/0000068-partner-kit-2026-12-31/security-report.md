# Security Report - Partner kit

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000068-partner-kit
**Wave:** not waved
**Version:** 0.27.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low. No finding is open.
- **Components Reviewed:** partner-portal, aws-hosting
- **Review Scope:** a fresh reviewer read the page, the routes, the samples, and the invite steps, and ran the samples against hostile requests. No second reviewer checked the fixes. Tests cover the fixes of the samples.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Signature check | Every sample compares in constant time, over the raw bytes, within 5 minutes | sound |
| Secret | No sample prints it, and the page reads it with no echo | sound |
| Public files | The routes serve listed names only. Traversal and prototype names get 404 | sound |
| Page | It holds no script, and the content security policy covers it | sound |
| Shipped dependencies | `npm audit --omit=dev` found 0 vulnerabilities, and the change adds none | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | high | availability | partner-portal | Eight stalled requests stopped the Java sample | Limit the request time | fixed |
| S-002 | high | data loss | partner-portal | The PHP sample could answer 200 after its work failed, so Svix never sent the event again | Hold the output back | fixed |
| S-003 | medium | integrity | partner-portal | The Python and Java samples could handle two repeats at the same moment | Handle one delivery at a time | fixed |
| S-004 | medium | availability | partner-portal | The web server inside PHP holds a whole body in memory | Say that samples are for trials | documented |
| S-005 | medium | availability | aws-hosting | The invite steps could store a bad partner id, which stops `core-api`, or replace the key of another partner | Check the id, and name the right step | fixed |

## Risk register

- R-001 stays open. The page tells partners to replace the memory of handled ids.
- R-003 stays open. The page tells partners to stop the tunnel.

## Before production

1. Run the partner kit check of the Mac guide once, over a real tunnel.
