---
title: "ADR 0020: one receiver and one BFF process per partner"
summary: "Each partner runs its own partner-receiver and partner-bff processes, each set up for one endpoint through environment variables. No process serves two partners."
status: "accepted"
component: "partner-receiver"
version: "0.6.0"
---
# ADR-0020 - One receiver and one BFF process per partner

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Component:** partner-receiver
**Decided by:** agent
**File:** `docs/adr/0020-one-receiver-and-bff-per-partner.md`
**Date:** 2026-12-13T03:32:05Z

## Context

The north star asks for a receiving API and a BFF for each partner. ADR-0014 gives each partner one Svix application. ADR-0018 lets a partner pick one auth option per endpoint. A partner's receiver needs that endpoint's signing secret and auth value to check each delivery. The north star allows no database, so a shared service would need its partner list from somewhere else.

## Decision

- Each partner runs one `partner-receiver` process and one `partner-bff` process.
- A receiver serves one endpoint. Its signing secret and auth option come from environment variables at start.
- A BFF reads one receiver, named in `RECEIVER_URL`.
- Both services bind to `127.0.0.1` by default. The receiver listens on port 3300 and the BFF on port 3400.
- System tests run four receivers on ports 3300 to 3303, one per auth option, and one BFF.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| One shared receiver for all partners | One process to run | Needs a partner and secret registry, which needs a store or a Svix read per call | The north star asks for a receiver per partner and allows no database |
| One process that holds both receiver and BFF | Fewer processes | The read side and the Svix-facing side share one port and one failure | The north star names two services, and the site needs a BFF it can reach apart from Svix |
| Receiver reads its secret from the portal at start | No secret in the environment | The receiver needs a partner token and a portal at start | It couples the receiver to the portal and adds a token to guard |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-receiver | Reads one endpoint's settings and serves one partner |
| partner-bff | Reads one receiver for one partner |
| partner-portal | None. Its endpoint secret route supplies the signing secret |

## Consequences

**Positive:**
- No partner registry and no data store beyond memory.
- One partner's fault or restart never touches another partner.

**Negative:**
- A partner with two endpoints runs two receivers.
- Each partner sets up its own secret, auth value, and read token by hand.

**Risks:**
- A partner copies the wrong secret into `RECEIVER_SIGNING_SECRET`, and every delivery gets 401. The operational model names the check.

## Related ADRs

- ADR-0014 - extends
- ADR-0018 - depends-on
