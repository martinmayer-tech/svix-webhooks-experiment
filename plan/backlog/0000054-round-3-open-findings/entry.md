---
title: "Backlog Entry: 0000054 - Close the round 3 open findings"
summary: "Test round 3 left three low and one informational security finding open, plus one probe finding. None blocks the local proof."
status: "open"
priority: "medium"
theme: "security"
---
# Backlog Entry: 0000054 - Close the round 3 open findings

**Source feature:** 0000049-test-round-3
**Source phase:** P3 Validate and Accept
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-25

---

## Problem

The P3 security review of round 3 found no critical or high issue. P3 fixed S-001, S-006, and S-007. These findings stay open:

- S-002, low: a timed-out `core-api` close counts the aborted batch as dropped, even when EventBridge stored it.
- S-003, low: two concurrent portal auth changes can restore a stale metadata snapshot. The view then differs from the Svix headers.
- S-004, low: if Svix applies a header write but its reply never arrives, the portal restores the old metadata. The view then differs from Svix.
- S-005, info: a failed onboarding undo leaves a pending partner listed. Round 5 added the partner id to its log line.

The round 3 units also found these:

- The BFF passes on a receiver `receivedAt` or `occurredAt` that is not a date-time.

## Suggested Action

- Log the aborted batch as "unknown" apart from the queued events it drops.
- Serialise auth changes for each endpoint, and read the Svix headers again before an undo.
- Hide a pending partner from the list, or mark it.
- Check each BFF reply field against its contract format before the BFF sends it.

## Observable condition

A new security review lists S-002, S-003, S-004, and S-005 as mitigated.

## Why Deferred

Row 0000059 closed S-008. The local proof runs on loopback with test partners only. Later test rounds own hardening (ADR-0016).
