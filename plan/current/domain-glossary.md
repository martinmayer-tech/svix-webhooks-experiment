---
title: "Domain Glossary - Test-and-fix round 1"
summary: "Terms used by the round 1 fixes."
status: "active"
version: "0.10.0"
---
# Domain Glossary - Test-and-fix round 1

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000047-test-round-1
**Version:** 0.10.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Test round | One pass of edge-case probes over every shipped component, with a failing test and a fix for each bug (ADR-0016) | round | plan |
| Probe finding | A bug that a round's probe confirmed, named B1 to B7 in `discovery.md` | finding, B-number | plan |
| Id hook | The `core-api` route hook that lowercases each id before a store reads it (ADR-0030) | none | core-api |
| Id field | A path `id`, a body field that ends in `Id`, or a query filter that ends in `Id`, each a `format: uuid` value | none | core-api |
| Safe limit | 9007199254740991, the largest whole number a JSON reader keeps exact. `Money.amount` and `offset` take it as their `maximum` | `Number.MAX_SAFE_INTEGER` | core-api |
| Unreadable body | A request body `core-api` cannot parse: malformed JSON, no content type, or a size over 1 MiB. It gets 400 `VALIDATION_ERROR` | none | core-api |
| Empty JSON body | A request with `content-type: application/json` and zero body bytes. `core-api` reads it as no body | none | core-api |
| Entry size | The bytes AWS counts for one `PutEvents` entry: UTF-8 `Source`, `DetailType`, `Detail`, and `Resources`, plus 14 for the time | none | core-api |
| Size split | The drainer rule that closes a batch before the entry that would pass 10 entries or 262,144 bytes | none | core-api |
| Size-checking fake | A test `PutEvents` client that refuses a call whose counted size passes 262,144 bytes, as AWS does | none | core-api tests |
| Normalised URL | The `href` of the parsed endpoint URL, which the portal stores and sends to Svix | `url.href` | partner-portal |
| Unsafe URL text | URL text with whitespace, a control character, a backslash, an `@` before the host, or no `//` after the scheme | none | partner-portal |
| EventId pattern | `^[A-Za-z0-9_-]{1,128}$`, the pattern every stored `svix-id` and every read id must match | `EventId` | partner-receiver, partner-bff |
| Cursor rule | The receiver's decode rule: base64url text of at most 200 characters that decodes to `{ "s": n }`, with `n` a safe whole number of 1 or more (ADR-0031) | none | partner-receiver, partner-bff |
| Client error | A framework error with a status from 400 to 499. The site answers 404 `NOT_FOUND` for it | 4xx | partner-site |
