---
title: "ADR 0060: a service believes X-Forwarded-For only from a listed proxy"
summary: "TRUSTED_PROXY_ADDRESSES names the load balancer. Behind it, each caller gets its own rate limit."
status: "proposed"
component: "core-api"
version: "0.24.0"
---
# ADR-0060 - A service believes X-Forwarded-For only from a listed proxy

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000066-hosted-on-aws
**Component:** core-api, partner-portal, partner-receiver, partner-bff
**Decided by:** agent
**File:** `docs/adr/0060-trusted-proxy-addresses.md`
**Date:** 2026-12-31T11:51:10Z

## Context

Four services count callers by address (ADR-0045). Behind a load balancer, every caller has the address of the balancer. One caller with a wrong key could then lock out all partners. ADR-0045 reads no `X-Forwarded-For`, because a caller can forge it.

## Decision

- `TRUSTED_PROXY_ADDRESSES` holds IP addresses and CIDR ranges, split by commas. Unset trusts none, so a local set-up stays as it is.
- When a request comes from a listed address, the service reads `X-Forwarded-For` from the right. The first address outside the list is the caller.
- The balancer adds the real address at the right end, so an entry that a caller sent never counts.
- Fastify does this through its `trustProxy` option. The option also changes `request.host` and `request.protocol`, and no service reads those. The BFF check and the `core-api` log read the raw `Host` header.
- The service refuses to start with a value that is not an address, or with a range wider than /8. An IPv6 range near `::` can hold every IPv4 address, so it needs a prefix of 104 or more.
- A proxy may add the caller port. The service drops it, so a new connection does not count as a new caller. All entries that are not addresses count as one caller.
- The setting sits in `src/rate-limit.ts`, which is the same file in all four services.
- This amends ADR-0045.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Trust a number of hops | One small number | A direct call to the service can forge its address | The list checks who sent the header |
| Trust every private address | No setting | Any host in the network can forge | The operator knows the balancer |
| Rate limits in the balancer or a firewall | None in the service | The failed sign-in count needs the reply of the service | It covers half the need |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api, partner-portal, partner-receiver, partner-bff | One setting each |

## Consequences

**Positive:**
- A caller over its limit blocks nobody else behind the same balancer.
- The log names the real caller address.

**Negative:**
- A wrong list brings the shared count back with no error.

**Risks:**
- A caller inside a listed range can forge its address, so the list must hold the balancer subnets only.

## Related ADRs

- ADR-0045 - amends
- ADR-0046 - related-to
