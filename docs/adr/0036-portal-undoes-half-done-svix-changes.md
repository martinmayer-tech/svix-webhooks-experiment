---
title: "ADR 0036: the portal undoes half-done Svix changes and refuses the header names Svix refuses"
summary: "An auth change writes the metadata first and puts it back if the header write fails. A failed onboarding deletes the new Svix application. The header check gains the names Svix v1.105.0 refuses."
status: "proposed"
component: "partner-portal"
version: "0.12.0"
---
# ADR-0036 - The portal undoes half-done Svix changes and refuses the header names Svix refuses

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000049-test-round-3
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0036-portal-undoes-half-done-svix-changes.md`
**Date:** 2026-12-25T02:27:30Z

## Context

ADR-0018 makes each portal change two Svix calls. Endpoint create already deletes the endpoint when the header write fails. Two other paths have no undo.

An auth change writes the headers, then the metadata. If the metadata write fails, Svix sends the new header while the view shows the old type (finding B2). The portal never reads a header value back, so it cannot restore the old headers.

Onboarding creates the application, then writes its token hash. If the hash write fails, a listed partner holds no token, and a retry makes a second one (finding B3).

Svix v1.105.0 also refuses 11 API key header names that the portal accepts. The partner gets 502 instead of the 400 that `quirks.md` promises (finding B1). The event types route returns 502 on a Svix fault, and its contract lists no 502 (finding B4).

## Decision

- An auth change writes the new metadata first, then the headers. If the header write fails, the portal writes the old metadata back and returns 502.
- Onboarding deletes the new application when the token hash write fails, and returns 502. The Svix port gains `deleteApplication`.
- A failed undo logs `webhook service undo failed` with the operation and Svix status, and the reply stays 502.
- The reserved header names gain `age`, `cache-control`, `content-encoding`, `content-language`, `content-location`, `expires`, `pragma`, `proxy-authenticate`, and `warning`.
- The reserved prefixes gain `x-amzn-`. With the nine names, this covers the 11 names the probe found.
- The reserved header names also gain `proxy-connection`, `http2-settings`, `max-forwards`, and `expect`. A proxy may drop or act on them (S-006).
- `GET /v1/event-types` lists 502 in its contract. The contract moves to version 0.12.0.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Keep headers first and restore the old headers on failure | The design named it | The portal never holds the old secret values (ADR-0018) | The portal would have to store secrets |
| Disable the endpoint after a failed auth change | Svix sends nothing wrong | The partner loses deliveries until a new change succeeds | A failed change should leave the old auth working |
| Create the application with a known `uid` and write the hash in one call | One call, no undo | The token embeds the Svix id, so the id must exist first | It changes the token shape for every partner |
| Hide a partner with a pending hash from the list | A leftover never shows | A leftover still exists in Svix, and a retry still duplicates it | The delete removes the cause |
| Copy the full Svix header block list | Every refused name gets 400 | Svix publishes no such list. The probe tested about 100 names | The probe list covers the names in common use |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | New call order on auth change, one undo on onboarding, a longer reserved list, and one contract status |

## Consequences

**Positive:**
- A failed change leaves the view and Svix in step.
- A partner learns of a refused header name with 400 and a field name.

**Negative:**
- An auth change makes three Svix writes when the header write fails.
- A metadata undo that also fails leaves the view on the new type while Svix sends the old header. The log line names the step.

**Risks:**
- A later Svix version refuses more names. The partner then gets 502 again until a round adds them.

## Related ADRs

- ADR-0018 - extends
- ADR-0017 - related-to

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
