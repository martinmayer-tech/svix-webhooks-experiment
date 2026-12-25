---
title: "Backlog Entry: 0000054 - Close the round 3 open findings"
summary: "Test round 3 left four low and one informational security finding open, plus two probe findings. None blocks the local proof."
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
- S-005, info: a failed onboarding undo leaves a pending partner listed. Its log line holds no partner id.
- S-008, low: the BFF accepts plain `http` to a remote receiver, so the read token travels in clear text.

The round 3 units also found these:

- A hung Svix call takes about 15 s to return 502, because the SDK tries 3 times with a 5 s timeout each.
- The BFF passes on a receiver `receivedAt` or `occurredAt` that is not a date-time.

## Suggested Action

- Log the aborted batch as "unknown" apart from the queued events it drops.
- Serialise auth changes for each endpoint, and read the Svix headers again before an undo.
- Log the application id on a failed onboarding undo.
- Refuse plain `http` to a host that is not loopback in the BFF settings check.
- Set one total time limit on each Svix call in the portal.
- Check each BFF reply field against its contract format before the BFF sends it.

## Observable condition

A new security review lists S-002, S-003, S-004, S-005, and S-008 as mitigated. A hung Svix call returns 502 within 6 s.

## Why Deferred

The local proof runs on loopback with test partners only. Later test rounds own hardening (ADR-0016).
