---
title: "Backlog Entry: 0000053 - Close the round 2 open findings"
summary: "Test round 2 left one medium, two low, and three informational security findings open. None blocks the local proof."
status: "open"
priority: "medium"
theme: "security"
---
# Backlog Entry: 0000053 - Close the round 2 open findings

**Source feature:** 0000048-test-round-2
**Source phase:** P3 Validate and Accept
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-24

---

## Problem

The P3 security review of round 2 found no critical or high issue. P3 fixed S-001, S-003, S-004, and S-006. These findings stay open:

- S-002, medium: the portal host check reads the URL only. A DNS name such as `127.0.0.1.nip.io` or `metadata.google.internal` passes. Only the Svix subnet blocklist guards it.
- S-005, low: `PORTAL_ALLOW_HTTP` turns off the private host check for `https` URLs too.
- S-007, low: names and descriptions accept lone surrogates and NUL, and the portal forwards them to Svix.
- S-008, info: a dispatcher router error starts no trace span. Non-400 router errors map to 404 with no log line.
- S-009, info: the portal and BFF logs hold the raw path and query for requests that the router accepts.
- S-010, info: the portal never checks again an endpoint that it stored before the host check.

## Suggested Action

- Confirm that the production Svix server blocks private subnets, or resolve each host name before the portal stores it.
- Split `PORTAL_ALLOW_HTTP` into one switch for `http` and one for private hosts.
- Refuse lone surrogates and control characters in names and descriptions.
- Start the dispatcher's tracing before its router runs, and log each router error code.
- Log the route template, not the raw path, in the portal and BFF.

## Observable condition

A new security review lists S-002, S-005, S-007, S-008, and S-009 as mitigated.

## Why Deferred

The local proof runs on loopback with test partners only. Later test rounds own hardening (ADR-0016).
