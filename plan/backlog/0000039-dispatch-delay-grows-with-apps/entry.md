---
title: "Backlog Entry: 0000039 - Dispatch delay grows with the Svix application count"
summary: "The dispatcher sends one Svix message per application, so its delay grows with partners, and test runs leave applications behind."
status: "open"
priority: "medium"
theme: "quality"
---
# Backlog Entry: 0000039 - Dispatch delay grows with the Svix application count

**Source feature:** 0000022-partner-portal
**Source phase:** P2 Implement
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-12

---

## Problem

The dispatcher lists every Svix application and sends one message to each, with 8 calls in flight. The local Svix server now holds 49 applications, because system tests never delete theirs. The dispatch delay p95 rose from 734 ms to 1886 ms. The target is 2 s, so the next test run may breach it. A real partner count would reach the same limit.

Run 0000048 measured it again on 2026-12-24. With 48 stale applications, REQ-305 AC-3 failed at 2003 ms. After the agent deleted them, the same test gave 343 ms.

## Suggested Action

- Make each system test delete the Svix applications it creates.
- Measure the dispatch delay against the application count, and set a target per partner count.
- Weigh a cached application list or a higher in-flight limit in the dispatcher.

## Observable condition

The dispatch delay p95 stays under 2 s after 10 full suite runs against one local Svix server.

## Why Deferred

The partner portal row does not change the dispatcher. The test rounds after row 8 own this fix (ADR-0016).
