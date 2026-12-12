---
title: "ADR 0018: endpoint auth as Svix endpoint headers"
summary: "Each endpoint auth option becomes a Svix endpoint header set after the create. The portal never returns a stored secret."
status: "proposed"
component: "partner-portal"
version: "0.5.0"
---
# ADR-0018 - Endpoint auth as Svix endpoint headers

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0018-endpoint-auth-as-svix-headers.md`
**Date:** 2026-12-12T09:34:49Z

## Context

The north star asks for auth options per endpoint. Svix signs each delivery but has no auth type field. Svix sends stored endpoint headers with each delivery. A probe against Svix server v1.105.0 showed three facts. The create call ignores `headers`. `PUT .../headers/` stores them. A read lists `Authorization` and `X-Api-Key` under `sensitive` with no values.

## Decision

- `none` sets no header. `bearer` sets `Authorization: Bearer {token}`. `apiKey` sets `{headerName}: {key}`. `basic` sets `Authorization: Basic {base64(username:password)}`.
- The portal creates the endpoint, then sets the headers. If the header write fails, it deletes the endpoint and returns 502.
- Endpoint metadata holds `authType`, `headerName`, and `username`, so reads can show them. It never holds a secret.
- The portal never reads header values back and never returns a secret.
- Reserved header names get 400: `Authorization` for `apiKey`, `Content-Type`, `Content-Length`, `Host`, `User-Agent`, and the `svix-`, `x-svix-`, and `webhook-` prefixes.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Headers in the create body | One call | Svix v1.105.0 drops them | The probe showed no stored header |
| Svix OAuth config per endpoint | Built in | Covers client credentials only, not the four options | The north star names Bearer, API key, and Basic |
| A portal-side proxy that adds auth | Full control | A second hop and a new data store for secrets | Svix headers already carry the secret |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | Maps each auth option to headers and metadata |

## Consequences

**Positive:**
- Svix delivers the auth header with each retry, so the receiver checks every call.
- Secrets live in one place, the Svix PostgreSQL.

**Negative:**
- Two Svix calls per create, with a delete if the second fails.
- A partner who forgets a secret must set a new one.

**Risks:**
- A future Svix version may change header handling. The system test in REQ-406 catches it.

## Related ADRs

- ADR-0017 - related-to
