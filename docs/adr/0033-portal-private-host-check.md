---
title: "ADR 0033: the portal refuses private endpoint hosts unless PORTAL_ALLOW_HTTP is on"
summary: "With PORTAL_ALLOW_HTTP off, the portal refuses an endpoint URL whose parsed host is loopback, private, shared, link-local, or a localhost name. The switch that opens http also opens these hosts for local runs."
status: "accepted"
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

- With `PORTAL_ALLOW_HTTP` off, `checkUrl` refuses a URL whose parsed host is a private host. It reads `URL.hostname` after the parser runs, so one check covers the hex, whole-number, octal, and short IPv4 forms.
- The refused IPv4 ranges are `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.0.0.0/24`, `192.0.2.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, `198.51.100.0/24`, `203.0.113.0/24`, `224.0.0.0/4`, and `240.0.0.0/4`, which holds `255.255.255.255`.
- The refused IPv6 ranges are `::/96`, `100::/64`, `fc00::/7`, `fe80::/10`, `fec0::/10`, and `ff00::/8`. An IPv4-mapped address meets the IPv4 test.
- The check refuses each IPv6 translation prefix whole, whatever IPv4 address it carries: SIIT `::ffff:0:0:0/96`, NAT64 `64:ff9b::/96` and `64:ff9b:1::/48`, 6to4 `2002::/16`, and Teredo `2001::/32`. No real webhook target lives in them (security finding S-001).
- The name `localhost` and any name that ends in `.localhost` count as private, with any number of final dots. The check strips every final dot before the name and IPv4 tests (security finding S-004).
- The metadata address `169.254.169.254` falls in the link-local range. The IPv6 form `fd00:ec2::254` falls in `fc00::/7`.
- With `PORTAL_ALLOW_HTTP` on, the check does not run. One switch keeps local runs working with no new setting.
- The check does no DNS lookup.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Resolve each name and test its addresses | Stops a name that points inside | A DNS call on every create, and the answer can change before Svix sends | The Svix subnet blocklist already guards names at send time |
| A new `PORTAL_ALLOW_PRIVATE_HOSTS` switch | Opens loopback apart from http | Every local run and suite sets a second variable | Every local run that needs one needs both |
| Refuse loopback only | Smallest change | A partner can still reach `10.x` or the metadata address | S-002 names private and metadata hosts |
| Decode the IPv4 address inside each translation prefix and test it | A public IPv4 address behind NAT64 or 6to4 still passes | More code, and Teredo hides its client address under an XOR | No real webhook target uses these prefixes, so refusing them whole is simpler and safe |
| Refuse only the private and loopback ranges, and let multicast, reserved, and documentation ranges pass | Fewer ranges to list | Svix would try to send to an address that no host can answer | Every IANA special-purpose range that is not public is refused |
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
- A partner on a public host reached only through NAT64 or 6to4 must register its IPv4 address or a name.
- A deploy that sets `PORTAL_ALLOW_HTTP` on also loses the host check.

**Risks:**
- A suite that registers a loopback URL with the switch off fails at once with 400. The Test impact scan lists each such suite.

## Related ADRs

- ADR-0019 - related-to

## Revision

2026-12-27: ADR-0050 amends this ADR. The portal also looks each host name up, and `PORTAL_ALLOW_PRIVATE_HOSTS` opens private hosts in place of `PORTAL_ALLOW_HTTP`.
