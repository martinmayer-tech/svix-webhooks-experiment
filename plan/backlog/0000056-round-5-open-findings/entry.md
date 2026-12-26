---
title: "Backlog Entry: 0000056 - Close the round 5 open findings"
summary: "Test round 5 left one informational security finding and five portal and site limits open. None blocks the local proof."
status: "open"
priority: "low"
theme: "security"
---
# Backlog Entry: 0000056 - Close the round 5 open findings

**Source feature:** 0000051-test-round-5
**Source phase:** P3 Validate and Accept
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-26

---

## Problem

The P3 security review of round 5 found no critical, high, or medium issue. P3 fixed S-001 to S-005. This finding stays open:

- S-006, info: nothing caps the open undos in the portal. 3,000 failed creates held 3,000 timers and about 20 MB for 15 to 20 s. It needs a valid token and a Svix that fails creates.

The round 5 units and probes also found these limits:

- A failed header write whose undo also fails leaves a disabled endpoint. The portal logs it but lists the endpoint with no mark.
- A token reissue whose Svix reply never arrives can void the old token. The operator then has to reissue again.
- A two-step portal change against a Svix that never answers takes about 10 s to give 502.
- A client that never ends its body can delay a stop past 10 s when the trace collector is down. The time is about 12 s for `core-api` and 11 s for the portal. Both come from reading the code.
- After the site drops a late summary failure, the old numbers stay on show until the next refresh.

## Suggested Action

- Cap the open undos, and log the unconfirmed line at once above the cap. Take it with the rate limit of 0000029.
- Show the disabled state of an endpoint in the portal list.
- Keep the old token hash until Svix confirms the new one.
- Give the whole stop one deadline that covers the outbox, the undo, and the trace flush.

## Observable condition

A new probe finds no unmarked disabled endpoint, and each service stops within 10 s with an open body and no collector.

## Why Deferred

The local proof runs on loopback with test partners only. ADR-0016 makes this the last test round, so the human decides what comes next.
