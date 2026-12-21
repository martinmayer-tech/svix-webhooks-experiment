---
title: "Backlog Entry: 0000052 - Close the round 1 open findings"
summary: "Test round 1 left one low and one informational security finding open. The same bad-URL gap may also affect three services that round 1 did not probe."
status: "open"
priority: "low"
theme: "security"
---
# Backlog Entry: 0000052 - Close the round 1 open findings

**Source feature:** 0000047-test-round-1
**Source phase:** P3 Validate and Accept
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-21

---

## Problem

The P3 security review of round 1 found no critical, high, or medium issue. P3 fixed S-001 and S-006. These items stay open:

- S-002, low: the portal `checkUrl` accepts loopback, private, link-local, and metadata hosts. It turns `0x7f000001` and `2130706433` into `127.0.0.1`. Only the Svix subnet allowlist stops them.
- S-004, info: the outbox sends an entry over 256 KB alone. AWS refuses it, so the outbox tries it 5 times and then drops it. The largest event today is about 120 KB.
- Bad URL: Fastify sends a path with a broken percent code to `frameworkErrors`, which skips the error handler. P3 fixed `core-api` and `partner-site`. Round 1 did not probe `partner-portal`, `partner-receiver`, `partner-bff`, or `webhook-dispatcher` for it.

## Suggested Action

- Refuse private and loopback hosts in `checkUrl` unless `PORTAL_ALLOW_HTTP` is on.
- Log an entry over 256 KB once and drop it without a retry.
- Probe each remaining service with `GET /%E0%A4%A`. Map the framework error to the service's error envelope.

## Observable condition

A new security review lists S-002 and S-004 as mitigated. Each service answers `GET /%E0%A4%A` in its own error envelope.

## Why Deferred

Neither finding can cause harm in the local proof. Later test rounds own hardening (ADR-0016).
