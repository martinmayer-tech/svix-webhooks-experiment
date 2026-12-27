---
title: "ADR 0051: a token reissue takes two writes"
summary: "The portal stages the next token hash beside the old one, and then drops the old one. A refused write or a lost Svix reply leaves a token that works."
status: "accepted"
component: "partner-portal"
version: "0.20.0"
---
# ADR-0051 - A token reissue takes two writes

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0051-two-step-token-reissue.md`
**Date:** 2026-12-27T23:16:55Z

## Context

A reissue overwrites the token hash in the Svix metadata of the partner. If Svix stores the write and loses the reply, the old token stops and nobody holds the next one (ADR-0042).

## Decision

- The first write keeps `tokenSha256` and adds `stagedTokenSha256`. The portal accepts a token that matches either.
- After Svix confirms it, the second write keeps the next hash alone.
- If the first write fails, the portal writes the old metadata back and returns 502. The old token works in every case.
- If the second write fails, the next token works in every case. The portal returns it with `oldTokenRevoked: false` and logs one line.
- `stagedTokenSha256` holds up to 20 hashes, because the portal cannot tell which staged token an operator holds. Svix takes 4,096 bytes of metadata.

`stagedTokenSha256` is an additive key in data that the portal owns.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Read the metadata after a lost reply | One write | The read can fail too, and Svix can apply the write later | It leaves the gap open |
| Return 502 after a failed second write | One reply shape | The old token may be void, and the operator never sees the next one | It causes the same fault |
| Expire the old token after a time | Revokes with no second write | A lost first reply still voids the old token | It causes the same fault |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | The reissue route, the token check, and one reply field |

## Consequences

**Positive:**
- An operator can reissue a token during a Svix fault.

**Negative:**
- A reissue makes one more Svix call.

**Risks:**
- After a failed second write, a leaked old token still works. The reply and the log say so, and another reissue ends it.
- Two reissues at the same time for one partner can still void one of the tokens.
- Svix can apply a write after the portal gave up on it. A late write voids the token of a second reissue that ended before it.
- The portal can stop after the second write and before its reply. The old token then stops, and nobody saw the next one.
- In each case, the operator reissues again.

## Related ADRs

- ADR-0017 - extends
- ADR-0042 - related-to
