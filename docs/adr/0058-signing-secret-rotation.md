---
title: "ADR 0058: Svix makes each new signing secret, and the old one signs for 24 hours more"
summary: "One portal call rotates the signing secret. Both secrets sign each delivery for 24 hours."
status: "proposed"
component: "partner-portal"
version: "0.23.0"
---
# ADR-0058 - Svix makes each new signing secret, and the old one signs for 24 hours more

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000065-endpoint-control
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0058-signing-secret-rotation.md`
**Date:** 2026-12-31T11:17:17Z

## Context

A partner cannot replace a leaked signing secret without a new registration. A receiver holds one secret, so a sudden change makes it refuse deliveries. A probe of Svix v1.105.0 showed two signatures on each delivery for 24 hours after a rotation. Svix refuses the eleventh rotation of one endpoint inside 24 hours.

## Decision

- `POST /v1/endpoints/{endpointId}/secret/rotate` returns the new secret. Svix makes it.
- The old secret signs for 24 hours more. The partner can't shorten that time.
- The Svix limit of ten rotations gives 409.
- If the reply gets lost, the partner reads the secret with the `GET` call that exists already.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Let the partner choose the secret | Fits a partner with its own secret store | A weak secret lets anybody forge a webhook | Svix makes a strong one |
| End the old secret at once after a leak | Fewer signatures | The receiver refuses each delivery until its change | A receiver that holds the new secret already refuses the leaked one |
| Rotate on a schedule | No forgotten secret | A partner with no automation loses deliveries | The partner decides when |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | One route and one port operation |

## Consequences

**Positive:**
- A partner replaces a leaked secret, and its receiver refuses no delivery.

**Negative:**
- A receiver that still holds the leaked secret accepts forged webhooks until the partner updates it.

**Risks:**
- A stolen partner token can use up the ten rotations. The operator reissues the token (ADR-0051).

## Related ADRs

- ADR-0017 - related-to
- ADR-0051 - related-to
