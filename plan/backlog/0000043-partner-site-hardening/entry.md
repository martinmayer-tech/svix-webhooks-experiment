---
title: "Backlog Entry: 0000043 - Harden the partner site before production"
summary: "The P3 security review left low and info site findings open. Each suits a local proof but needs action before production."
status: "open"
priority: "low"
theme: "security"
---
# Backlog Entry: 0000043 - Harden the partner site before production

**Source feature:** 0000041-partner-site
**Source phase:** P3 Validate and Accept
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-15

---

## Problem

The P3 security review of `partner-site` found no critical, high, or medium issue. It left these findings open:

- S-001, low: `SITE_BFF_URL` accepts `*` or `;` in the host, and that value reaches the page policy.
- S-002, low: `SITE_BFF_URL` accepts `http:` for any host.
- S-003, info: `HOST` takes any address with no warning.
- S-005, info: an event id of `..` sends the detail call to another BFF path.
- S-006, info: Fastify answers a malformed URL with its own reply, without `nosniff`. Run 0000047 fixed this.
- S-008, info: the page policy lacks Trusted Types.

The review also found that the site raises the likelihood of 0000023 S-001, the BFF DNS rebinding gap. Backlog entry 0000042 holds that fix.

## Suggested Action

- Allow only host characters in `SITE_BFF_URL`, and require `https:` for a BFF off loopback.
- Refuse a non-loopback `HOST` without TLS.
- Check the event id against the contract pattern before the detail call.
- Answer framework errors with the `core-api` envelope and `nosniff`.
- Add `require-trusted-types-for 'script'` to the page policy.

## Observable condition

A new security review of `partner-site` lists S-001, S-002, S-003, S-005, S-006, and S-008 as mitigated.

## Why Deferred

The north star asks for a local proof. The test rounds after the roadmap rows own production hardening (ADR-0016).
