---
title: "ADR 0040: core-api body charset and settings rules"
summary: "core-api decodes JSON bodies with a fatal UTF-8 decoder and accepts only a UTF-8 charset. It answers 404 for an unknown route before the body parser, and reads PORT and HOST by the rules of the other services."
status: "accepted"
component: "core-api"
version: "0.13.0"
---
# ADR-0040 - core-api body charset and settings rules

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0040-core-api-body-charset-and-settings-rules.md`
**Date:** 2026-12-25T09:21:28Z

## Context

The `core-api` JSON parser reads the body as a UTF-8 string and ignores the charset. A Latin-1 body gets stored with U+FFFD in place of each foreign letter, and the reply is 201 (finding A1). REQ-1101 sets 400 for a body the service cannot read.

The body parser also runs before the not-found handler. An unknown route with a bad JSON body gets 400, where the contract sets 404 (finding A3).

`server.ts` reads `PORT` with `Number` and `HOST` with `??`. An empty `HOST` binds every interface, against ADR-0023 (finding B1). An empty `PORT` or `0` takes a random port, and a bad value or a used port ends in a stack trace (finding B2). The other five services already check both.

## Decision

- The parser takes the body as a buffer and decodes it with `TextDecoder('utf-8', { fatal: true })`. A decode failure gets 400 `VALIDATION_ERROR`.
- The parser accepts a `Content-Type` with no charset, or with `utf-8` or `utf8` in any case. Any other charset gets the same 400.
- An `onRequest` hook after the key check answers 404 `NOT_FOUND` for a request that matches no route. The body parser never runs for it.
- A new `src/core-api/src/settings.ts` reads `PORT` and `HOST` with the BFF and dispatcher rules. An unset or empty value takes the default.
- `PORT` must match `^\d+$` and fall from 1 to 65535. A miss stops the start with one named line and exit code 1.
- A listen failure stops the start with one `core-api failed to start:` line and exit code 1.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Decode Latin-1 and other charsets | Accepts more clients | Each charset needs a decoder, and the contract names JSON in UTF-8 only | RFC 8259 sets UTF-8 for JSON between systems |
| Accept `utf-8` only, not `utf8` | Strict spelling | Some clients send `utf8`, which Node and browsers read as UTF-8 | The design accepts both spellings |
| Refuse a body that holds U+FFFD | Small change | A client may send U+FFFD on purpose | The fatal decoder tells a real letter from a bad byte |
| Move the not-found check into the parser | One place | The parser runs only for some types, so a form body still gets 415 | A hook covers every content type |
| Allow `PORT=0` for tests | Tests may take a random port | Every other service refuses 0, and a real start then binds an unknown port | One rule for all services |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | A stricter JSON parser, an early not-found hook, and a settings module |

## Consequences

**Positive:**
- `core-api` never stores altered text.
- An empty `HOST` binds loopback, and a bad setting names itself in one line.

**Negative:**
- A client that sends JSON in another charset now gets 400.
- A launcher that passed `PORT=0` must name a real port.

**Risks:**
- A client sends a charset label such as `UTF-8` with quotes. The parser strips quotes from the parameter value, as RFC 9110 allows.

## Related ADRs

- ADR-0023 - extends
- ADR-0030 - extends
- ADR-0032 - related-to

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
