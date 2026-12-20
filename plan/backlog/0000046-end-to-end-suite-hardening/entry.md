---
title: "Backlog Entry: 0000046 - Harden the end-to-end suite"
summary: "The P3 security review of the end-to-end suite left four low and two informational findings open. None blocks the local proof."
status: "open"
priority: "low"
theme: "security"
---
# Backlog Entry: 0000046 - Harden the end-to-end suite

**Source feature:** 0000025-end-to-end-proof
**Source phase:** P3 Validate and Accept
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-20

---

## Problem

The P3 security review of `end-to-end` found no critical or high issue. P3 fixed S-001, S-002, S-007, S-008, and S-011. These findings stay open:

- S-003, low: the REQ-902 spec scans no page, reply, or log. The REQ-901 log scan runs only in its last test.
- S-004, low: on a failed test, Playwright writes a page snapshot that holds input values, password fields included.
- S-005, low: the config keeps any `E2E_TEST_` value that the runner already holds, with no warning.
- S-006, low: children stop on the worker `exit` event only, so a signal can leave orphans on the suite ports.
- S-009, info: an `extra` value can override `HOST` or the dummy AWS pair.
- S-010, info: the Svix token grants full access to the default organisation for 1 hour.

## Suggested Action

- Run the secret scan in an `afterAll` hook of each spec.
- Clear password fields before a test can fail, or turn off the error context snapshot.
- Warn when the runner presets an `E2E_TEST_` value.
- Add `SIGINT` and `SIGTERM` handlers that stop each child.
- Spread `DUMMY_AWS` and `HOST` after `extra`.

## Observable condition

A new security review of `end-to-end` lists S-003, S-004, S-005, S-006, and S-009 as mitigated.

## Why Deferred

The suite runs on a throwaway stack with per-run secrets. The test rounds after the roadmap rows own hardening (ADR-0016).
