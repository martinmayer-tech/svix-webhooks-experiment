---
title: "ADR 0057: a new endpoint URL needs its auth again, and a turn-on checks the endpoint first"
summary: "One call changes an endpoint. A URL change on an endpoint with stored auth headers must send the auth again."
status: "accepted"
component: "partner-portal"
version: "0.23.0"
---
# ADR-0057 - A new endpoint URL needs its auth again, and a turn-on checks the endpoint first

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000065-endpoint-control
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0057-endpoint-change-and-turn-on.md`
**Date:** 2026-12-31T11:17:17Z

## Context

Before this decision, a partner could change only the auth of an endpoint. When a URL changes, Svix keeps the stored auth headers and sends the stored secret to the new URL. The portal never returns that secret (ADR-0018). With a plain URL change, a person with a stolen partner token could read it.

Svix can also hold a disabled endpoint with no auth headers, after a registration that failed halfway.

## Decision

- `PATCH /v1/endpoints/{endpointId}` changes the URL, description, event types, and auth. A field that the body leaves out stays as it is. `eventTypes: null` means every event type.
- A new URL must pass the host check of ADR-0050.
- If Svix stores any auth header for the endpoint, a new URL needs `auth` in the same call. The same applies if the metadata names an auth option. The portal checks both, since either can be out of date.
- The portal writes the new headers before the new URL, so the old secret never goes to the new URL.
- If the URL write then fails, the old URL gets the new secret until the partner sends the change again. The portal cannot restore a secret that it never held.
- `POST /v1/endpoints/{endpointId}/enable` turns an endpoint on. The portal answers 409 if the stored URL breaks the rules for a new endpoint, or if the auth header is missing.
- One portal process makes one change of an endpoint at a time. The change, the turn-on, the auth write, and the last step of a registration share that lock.
- A partner cannot turn its own endpoint off, because Svix never delivers the events of that time.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Need the auth only when the host changes | Fewer refusals | Many partners share one host at a hosting service | On a shared host, a new path can lead to another partner |
| Clear the auth headers on a URL change | One call fewer | The new URL refuses each delivery until the partner sets the auth | The partner loses deliveries |
| Turn the endpoint off during the change | No URL gets a wrong secret | Svix never delivers the events of that time | The partner loses events |
| Write the URL before the headers | The usual order | The new URL can get the old secret | A stolen token could then collect the stored secret |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | Two routes, two port operations, one body check, and one lock for each endpoint |

## Consequences

**Positive:**
- A partner moves its receiver and keeps the log, the endpoint id, and the signing secret.

**Negative:**
- A partner with an auth option types its secret again for each URL change.

**Risks:**
- A stolen partner token can still move an endpoint and read later events. The operator reissues the token (ADR-0051).
- The lock covers one process. With two portal processes, two changes at once can join the URL of one with the secret of the other.

## Related ADRs

- ADR-0018 - extends
- ADR-0050 - extends
- ADR-0036 - related-to
