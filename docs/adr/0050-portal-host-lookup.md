---
title: "ADR 0050: the portal looks each host name up, and private hosts have their own switch"
summary: "The portal refuses an endpoint whose host has any private address or none. PORTAL_ALLOW_PRIVATE_HOSTS opens private hosts, apart from http."
status: "accepted"
component: "partner-portal"
version: "0.20.0"
---
# ADR-0050 - The portal looks each host name up, and private hosts have their own switch

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0050-portal-host-lookup.md`
**Date:** 2026-12-27T23:16:55Z

## Context

ADR-0033 tests the text of an endpoint host. A name such as `127.0.0.1.nip.io` passes, and only the Svix subnet blocklist stops the delivery. A first real partner makes a second guard worth its cost. One switch also opens `http` and private hosts together.

## Decision

- The portal asks DNS for the A and AAAA records of each host name before it stores an endpoint. It tests each address against the ranges of ADR-0033, and against five more: `2001:2::/48`, `2001:db8::/32`, `3fff::/20`, `192.88.99.0/24`, and every IPv6 address outside `2000::/3`.
- It refuses on any doubt: one private address, no address, a DNS fault, or no answer within 3 s.
- Every refusal gives the same 400 text, so a partner cannot learn which internal names exist.
- The lookup uses the DNS client of Node, not `getaddrinfo`. A slow name then holds no thread, and `/etc/hosts` and search domains do not count.
- `PORTAL_ALLOW_PRIVATE_HOSTS` opens private hosts and skips the lookup. `PORTAL_ALLOW_HTTP` opens `http` only.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Rely on the Svix blocklist | No DNS call | One wrong Svix setting opens the network | A real partner needs a second guard |
| Use `getaddrinfo` | Reads `/etc/hosts` too | Four slow names stop every other lookup of the process | It opens a denial of service |
| Accept a name on a DNS fault | No refusal during an outage | A partner can cause the fault for its own name | It opens the check |
| Look the name up at each send | Catches a later change | The portal sends nothing | Svix tests the address at each send |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | One module, one setting, and one check on endpoint creation |
| The suites that register a loopback receiver | They set both switches |

## Consequences

**Positive:**
- A name that points inside gets 400 at once, and the partner knows why.

**Negative:**
- A registration waits for DNS, up to 3 s.
- A run that sets `PORTAL_ALLOW_HTTP` alone must set the second switch for a loopback receiver.

**Risks:**
- A name can change its address after the check. Svix refuses a private address at send time.

## Related ADRs

- ADR-0033 - extends
