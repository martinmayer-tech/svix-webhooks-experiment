---
title: "Backlog Entry: 0000042 - Harden the partner receiver and BFF before production"
summary: "The P3 security review left two medium and several low receiver and BFF findings open. Each suits a local proof but needs action before production."
status: "open"
priority: "medium"
theme: "security"
---
# Backlog Entry: 0000042 - Harden the partner receiver and BFF before production

**Source feature:** 0000023-partner-receiver-bff-site
**Source phase:** P3 Validate and Accept
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-13

---

## Problem

The P3 security review of `partner-receiver` and `partner-bff` found no critical or high issue. It left these findings open:

- S-001, medium: the BFF has no `Host` header check. A hostile page can use DNS rebinding to read `/v1/webhooks` from a browser on the same machine.
- S-002, medium: the receiver serves plain HTTP, and the Mac guide binds it to all interfaces.
- S-003, low: the Mac guide has the human type tokens and passwords as literal values, so they reach shell history.
- S-004, low: at the top cap, the store can hold about 25 GiB. Each read copies the whole store.
- S-005, low: `POST /webhooks` has no rate limit, by choice (ADR-0045). A flood of refused deliveries costs one hash each.
- S-007, low: the BFF accepts a non-loopback `HOST` with no warning.
- S-008, low: `RECEIVER_URL` accepts `http:` for any host, and the fetch follows redirects.
- S-011, info: both services start through `tsx`, a root dev dependency.

S-006 stays with risk R-008. S-009, S-010, and S-012 need no action.

## Suggested Action

- Check the `Host` header in the BFF against a loopback allowlist.
- Put TLS in front of the receiver, or refuse a non-loopback `HOST` without it.
- Generate the guide's secrets with `openssl` in the shell that uses them.
- Lower the store cap, and page reads without a full copy.
- Refuse `http:` for a non-loopback `RECEIVER_URL`, and stop the fetch from following redirects.
- Build both services to JavaScript for a production start.

## Observable condition

A new security review of both components lists S-001 to S-005, S-007, S-008, and S-011 as mitigated.

## Why Deferred

The north star asks for a local proof. The test rounds after the roadmap rows own production hardening (ADR-0016).
