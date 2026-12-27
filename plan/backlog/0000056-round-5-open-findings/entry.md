---
title: "Backlog Entry: 0000056 - Close the round 5 open findings"
summary: "Four low limits stay open: a slow two-step change, a slow stop, stale site numbers, and endpoints from before the host check."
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

Feature 0000062 closed the undo cap, the disabled mark, and the token reissue. These limits stay open:

- A two-step portal change against a Svix that never answers takes about 10 s to give 502.
- A client that never ends its body can delay a stop past 10 s when the trace collector is down. The time is about 12 s for `core-api` and 11 s for the portal. Both come from reading the code.
- After the site drops a late summary failure, the old numbers stay on show until the next refresh.
- The portal never checks again an endpoint that it stored before version 0.20.0. Svix refuses a private address at each send.

## Suggested Action

- Give the whole stop one deadline that covers the outbox, the undo, and the trace flush.
- Mark the numbers on the site as old after a failed refresh.

## Observable condition

Each service stops within 10 s with an open body and no collector, and the site marks old numbers.

## Why Deferred

The local proof runs on loopback with test partners only. ADR-0016 makes this the last test round, so the human decides what comes next.
