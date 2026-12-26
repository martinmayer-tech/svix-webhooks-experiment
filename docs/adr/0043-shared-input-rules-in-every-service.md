---
title: "ADR 0043: the round 3 and 4 input rules reach every service"
summary: "The settings, raw HTTP error, early 404, and JSON body rules of ADR-0037, ADR-0039, and ADR-0040 now hold in each sibling service. Both Ajv validators accept only a plain 36-character UUID."
status: "accepted"
component: "partner-portal"
version: "0.14.0"
---
# ADR-0043 - The round 3 and 4 input rules reach every service

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0043-shared-input-rules-in-every-service.md`
**Date:** 2026-12-26T19:31:57Z

## Context

Rounds 3 and 4 fixed each input fault in the service where the probe found it. Round 5 found the same faults in the siblings (findings B2 to B8). ADR-0039 left `core-api`, the dispatcher, and the portal to this round.

Round 5 also found that `ajv-formats` accepts a `urn:uuid:` prefix (finding A1). `core-api` then compares the prefixed id with a plain one, and a list filter returns 200 with no rows.

## Decision

Settings that can never work stop the start, and the error never holds the value:

- `HOST` follows the `core-api` rule in all six services: an IP address or a host name. A name may hold underscores, as names in a hosts file do. A listen fault prints only its call and code.
- `SVIX_SERVER_URL` in the portal and the dispatcher refuses a user part, a query, and a fragment. A path stays valid.
- `RECEIVER_READ_TOKEN`, `PORTAL_OPERATOR_TOKEN`, and `SVIX_AUTH_TOKEN` hold visible ASCII only, `!` to `~`.
- A service that sends a value drops its outer whitespace first, because `fetch` drops it too. This covers `SVIX_AUTH_TOKEN`, `SVIX_SERVER_URL`, and the `RECEIVER_READ_TOKEN` of the BFF. A token file with a final line break worked in 0.13.0 and still works (security finding S-005).
- `RECEIVER_AUTH_TOKEN` follows the same rule. The receiver checks an auth value only when `RECEIVER_AUTH_TYPE` uses it.
- `RECEIVER_API_KEY` holds printable ASCII and may hold inner spaces and tabs, but none at either end. A header value loses its outer spaces and keeps its inner ones.
- `RECEIVER_BASIC_USERNAME` refuses only a colon, which ends the name. `RECEIVER_BASIC_PASSWORD` has no character check. The pair travels as base64 of UTF-8, so any other character can match.
- The portal stays stricter. It refuses a space or a letter outside ASCII in each endpoint secret, and in an endpoint user name.
- The `EVENTS_PUBLISHER` error in `core-api` no longer holds the value.

Requests get the same answer from every service:

- `core-api`, the dispatcher, and the portal gain the ADR-0039 client error handler and its check for a missing `Host`.
- The portal, the BFF, and the receiver answer 404 for an unknown route before the body parser runs. A bad chunk after that 404 gets a raw 400 on the same socket, which then closes.
- The portal reads JSON as `core-api` does: strict UTF-8, a UTF-8 charset only, and an empty body as no body.
- `core-api` and `api-events` register their own `uuid` format. It accepts 36 characters in either case and no prefix.

Each service keeps its own copy, as ADR-0032 sets.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| One shared package for the rules | One copy, so no sibling falls behind | A new workspace, and envelopes and messages differ by service | ADR-0032 settled it, and this is the last round |
| Strip `urn:uuid:` and accept the id | Friendlier to a client | The contract names a plain UUID, and events would carry two forms | One form keeps each comparison exact |
| Add a `pattern` to each schema | The contract states the form | It edits 11 event schemas and the contract for one format | The format rule covers each use at once |
| Accept Latin-1 letters in a token | Some clients can send them | Clients differ on the bytes they send | The portal already holds endpoint secrets to ASCII |
| Trim a token that a service compares with a request | The start succeeds | It hides a copy fault, and no request matched such a value before | A named error is clearer |

## Affected Components

| Component | Impact |
|-----------|--------|
| api-events | A strict `uuid` format |
| core-api | A strict `uuid` format, the client error handler, and one start message |
| webhook-dispatcher | The client error handler, and the `HOST`, URL, and token checks |
| partner-portal | The client error handler, early 404, JSON body rules, and the `HOST`, URL, and token checks |
| partner-receiver | The early 404, and the `HOST` and token checks |
| partner-bff | The early 404, and the `HOST` and token checks |
| partner-site | The `HOST` check |

## Consequences

**Positive:**
- Each fault gets one rule in every service that this ADR names for it.
- A value that can never work stops the start with its name.

**Negative:**
- Each rule now lives in up to six copies.
- A token with a letter outside ASCII stops the start, even where one client could send it. The Basic pair is the exception.
- An event with a `urn:uuid:` id counts as invalid, so the dispatcher deletes it. `core-api` never makes one.

**Risks:**
- A deployment holds a value that the new checks refuse. The start error names the variable, so an operator can fix it.

## Related ADRs

- ADR-0037 - extends
- ADR-0039 - extends
- ADR-0040 - extends
- ADR-0032 - depends-on

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
