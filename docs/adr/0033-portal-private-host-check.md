---
title: "ADR 0033: the portal refuses private endpoint hosts unless PORTAL_ALLOW_HTTP is on"
summary: "With PORTAL_ALLOW_HTTP off, the portal refuses an endpoint URL whose parsed host is loopback, private, shared, link-local, or a localhost name. The switch that opens http also opens these hosts for local runs."
status: "proposed"
component: "partner-portal"
version: "0.11.0"
---
# ADR-0033 - The portal refuses private endpoint hosts unless PORTAL_ALLOW_HTTP is on

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000048-test-round-2
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0033-portal-private-host-check.md`
**Date:** 2026-12-24T11:59:41Z

## Context

The portal accepts `https://0x7f000001/`, which the URL parser reads as `127.0.0.1` (backlog item S-002). A partner could point Svix at an internal address. Svix blocks private addresses by default, but CI and local runs open `127.0.0.1/32` (ADR-0019). The portal is the first place a partner URL arrives.

Local runs and the system suites register `http://127.0.0.1` endpoints with `PORTAL_ALLOW_HTTP` on.

## Decision

- With `PORTAL_ALLOW_HTTP` off, `checkUrl` refuses a URL whose parsed host is a private host. It reads `URL.hostname` after the parser runs, so the hex, whole-number, octal, and short IPv4 forms all meet one test.
- The refused IPv4 ranges are `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, and `192.168.0.0/16`.
- The refused IPv6 ranges are `::/96`, `fc00::/7`, and `fe80::/10`. An IPv4-mapped address meets the IPv4 test.
- The name `localhost` and any name that ends in `.localhost` count as private, with or without a final dot.
- The metadata address `169.254.169.254` falls in the link-local range. The IPv6 form `fd00:ec2::254` falls in `fc00::/7`.
- With `PORTAL_ALLOW_HTTP` on, the check does not run. One switch keeps local runs working with no new setting.
- The check does no DNS lookup.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Resolve each name and test its addresses | Stops a name that points inside | A DNS call on every create, and the answer can change before Svix sends | The Svix subnet blocklist already guards names at send time |
| A new `PORTAL_ALLOW_PRIVATE_HOSTS` switch | Opens loopback apart from http | Every local run and suite sets a second variable | Every local run that needs one needs both |
| Refuse loopback only | Smallest change | A partner can still reach `10.x` or the metadata address | S-002 names private and metadata hosts |
| Test the raw text with patterns | No parser step | Misses forms such as `0x7f000001` and `127.1` | The parser already folds every form |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | One host test in `checkUrl` and one new contract description line |

## Consequences

**Positive:**
- A partner can no longer register a literal internal address in a deployed portal.
- Local runs keep their loopback endpoints with the switch they already set.

**Negative:**
- A name that resolves to a private address still passes.
- A deploy that sets `PORTAL_ALLOW_HTTP` on also loses the host check.

**Risks:**
- A suite that registers a loopback URL with the switch off fails at once with 400. The Test impact scan lists each such suite.

## Related ADRs

- ADR-0019 - related-to
